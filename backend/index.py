import numpy as np
import nibabel as nib
from PIL import Image
import cv2

from flask import request, send_file, Flask, jsonify
from flask_cors import CORS

import os, io, zipfile, shutil, tempfile
import threading, subprocess, uuid, base64
import SimpleITK as sitk
import docker
import torch
from huggingface_hub import snapshot_download 

REPO_ID = "nnInteractive/nnInteractive"
MODEL_NAME = "nnInteractive_v1.0" 
DOWNLOAD_DIR = "./nnInteractive/temp" 

download_path = snapshot_download(
    repo_id=REPO_ID,
    allow_patterns=[f"{MODEL_NAME}/*"],
    local_dir=DOWNLOAD_DIR
)


# from nnInteractive.inference.inference_session import nnInteractiveInferenceSession
# model_path = os.path.join(DOWNLOAD_DIR, MODEL_NAME)
# session = nnInteractiveInferenceSession(
#     device=torch.device("cuda:0"),
#     use_torch_compile=False, 
#     verbose=False,
#     torch_n_threads=os.cpu_count(),
#     do_autozoom=True,  
#     use_pinned_memory=True,
# )

# session.initialize_from_trained_model_folder(model_path)

client = docker.from_env()

app = Flask(__name__)
CORS(app)

PARENT_DIR = os.path.abspath("./docker_io")
UPLOAD_DIR = "./viewer_uploads"

os.makedirs(PARENT_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)

def run_docker(inputs_path, outputs_path):
    subprocess.run([
        "docker", "run", "--gpus", "device=0", "-m", "128G",
        "-v", f"{inputs_path}:/workspace/inputs/",
        "-v", f"{outputs_path}:/workspace/outputs/",
        "qchen99/suprem:v1",
        "/bin/bash", "-c", "sh predict.sh"
    ])
    
    

@app.route('/interact', methods=["POST"])
def handle_interaction():
    data = request.get_json()
    file_id = data['file_id']
    interaction = data['interaction']
    type, positive = data['type']
    spacing = data['spacing']
    angle = data['angle']

    nii_path = os.path.join(UPLOAD_DIR, file_id)
    img = nib.load(nii_path)
    data = img.get_fdata()
    affine = img.affine
    spacing = np.sqrt((affine[:3, :3] ** 2).sum(axis=0))
    # origin = affine[:3, 3]
    # direction = (affine[:3, :3] / spacing).flatten()

    img_data = np.transpose(data, (2, 1, 0))
    img_data = np.expand_dims(data, axis=0)

    # session.set_image(img_data)

    # target_tensor = torch.zeros(img_data.shape[1:], dtype=torch.uint8)
    # session.set_target_buffer(target_tensor)
    # if type == "Scribble" or type == "Lasso":
    #     mask = np.zeros(img.shape, dtype=np.uint8)

    #     for x in interaction:
    #         x.pop(angle)
    #     points = np.array(interaction, dtype=np.int32)
    #     slice_mask = np.zeros((img.shape[1], img.shape[2]), dtype=np.uint8)
    #     cv2.fillPoly(slice_mask, [points], 1)

    #     mask[interaction[0][angle]] = slice_mask

    
    # if type == "Point":
    #     session.add_point_interaction(interaction, include_interaction=positive)
    # elif type == "Bounding Box":
    #     session.add_bbox_interaction(interaction, include_interaction=positive)
    # elif type == "Scribble":
    #     session.add_scribble_interaction(interaction, include_interaction=positive)
    # elif type == "Lasso":
    #     session.add_lasso_interaction(interaction, include_interaction=positive)
    # else:
    #     return f"Unsupported type: {type}", 404

    # results = session.target_buffer.clone()

    # session.set_target_buffer(torch.zeros(img_data.shape[1:], dtype=torch.uint8))
    # session.reset_interactions() 
    
    # arr = results.permute(1, 2, 0).cpu().numpy()
    # rgb range
    
    results = torch.load("saved_res.pt").detach().cpu().numpy()
    # results = torch.randn((90, 41, 248)).detach().cpu().numpy()
    arr = np.clip(results, 0, 1)
    arr = (arr * 255).astype(np.uint8)
    img_base64, aspect_ratio = process_slice(data, spacing, angle, 0)
    res = [img_base64]
    for z in range(1, arr.shape[angle]):
        base64, aspect_ratio = process_slice(arr, spacing, angle, z, aspect_ratio)
        res.append(base64)
    # img = cv2.resize(arr, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
    
    return jsonify(res)
    
def process_slice(data, spacing, axis, z, aspect_ratio=None, resize=True):
    if axis == 0:
        slice_2d = data[z, :, :]
        subspacing = [spacing[1], spacing[2]]
    elif axis == 1:
        slice_2d = data[:, z, :]
        subspacing = [spacing[0], spacing[2]]
    else:
        slice_2d = data[:, :, z]
        subspacing = [spacing[1], spacing[0]]

    if resize:
        slice_2d = np.rot90(slice_2d, k=1)
        slice_2d = np.fliplr(slice_2d)

    rows, cols = slice_2d.shape
    
    if (aspect_ratio == None):
        aspect_ratio = (cols * subspacing[0]) / (rows * subspacing[1])
        
    new_w = slice_2d.shape[1]
    new_h = int(round(new_w / aspect_ratio))

    ptp = np.ptp(slice_2d)
    if ptp == 0:
        slice_norm = np.zeros_like(slice_2d)
    else:
        slice_norm = (slice_2d - np.min(slice_2d)) / ptp

    img_uint8 = (slice_norm * 255).astype(np.uint8)
    if resize:
        img_uint8 = cv2.resize(img_uint8, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
    
    _, encoded_img = cv2.imencode('.png', img_uint8)
    img_bytes = encoded_img.tobytes()
    img_base64 = base64.b64encode(img_bytes).decode('utf-8')
    return img_base64, aspect_ratio

@app.route('/processNiftiFile', methods=["POST"])
def process_nifti_file():
    file = request.files['file']
    suffix = ".nii"
    if file.filename.endswith(".nii.gz"):
        suffix = ".nii.gz"
    elif file.filename.endswith(".nii"):
        suffix = ".nii"
    else:
        return jsonify({"error": "Invalid file type"}), 400
    
    
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix, dir=UPLOAD_DIR) as tmp:
        file.save(tmp.name)
        tmp.flush()
        tmp.close()

        img = nib.load(tmp.name)
        data = img.get_fdata()
        slope = 1 if np.isnan(float(img.header['scl_slope'])) else float(img.header['scl_slope'])
        intercept = 0 if np.isnan(float(img.header['scl_inter'])) else float(img.header['scl_inter'])

    file_id = os.path.basename(tmp.name)
    slices = []
    affine = img.affine
    
    center_idx = [(dim - 1) / 2 for dim in img.shape]
    center4 = np.array([*center_idx, 1])

    center_affine = affine @ center4
    center = [i for i in center_affine]
    center[0] = -1 * center[0]
    
    origin = affine[:3, 3]
    spacing = [
        np.linalg.norm(affine[:3, 0]),
        np.linalg.norm(affine[:3, 1]),
        np.linalg.norm(affine[:3, 2])
    ]
    
    # saggital x coronal y axial z
    for i in range(3):
        arr = []
        img_base64, aspect_ratio = process_slice(data, spacing, i, 0)
        for z in range(1, data.shape[i]):
            img_base64, _ = process_slice(data, spacing, i, z, aspect_ratio=aspect_ratio)
            arr.append(img_base64)
        
        slices.append(arr)
        
    shape = data.shape
    return jsonify({
        "file_id": file_id,
        "spacing": spacing,
        "slices": slices,
        "center": center,
        "HU": {
            "slope": slope,
            "intercept": intercept
        },
        "shape": shape
    })
    
@app.route('/slice_voxels', methods=["POST"])
def slice_voxels():
    data = request.get_json()
    file_id = data['file_id']
    axis = int(data['axis'])
    index = int(data['index'])

    nii_path = os.path.join(UPLOAD_DIR, file_id)
    img = nib.load(nii_path)
    data = img.get_fdata()
    slope = 1 if np.isnan(float(img.header['scl_slope'])) else float(img.header['scl_slope'])
    intercept = 0 if np.isnan(float(img.header['scl_inter'])) else float(img.header['scl_inter'])

    if axis == 0:
        slice_2d = data[index, :, :]
    elif axis == 1:
        slice_2d = data[:, index, :]
    elif axis == 2:
        slice_2d = data[:, :, index]
    else:
        return "Invalid axis", 400

    slice_2d = slope * slice_2d + intercept

    return jsonify({
        "shape": slice_2d.shape,
        "voxels": slice_2d.tolist()
    })

    
    
@app.route('/processFiles', methods=['POST'])
def process_files():
    job_id = str(uuid.uuid4())
    input_folder = f"{PARENT_DIR}/{job_id}/inputs"
    output_folder = f"{PARENT_DIR}/{job_id}/outputs"
    os.makedirs(input_folder)
    os.makedirs(output_folder)
    for i, f in enumerate(request.files.getlist("files")):
        str_subpath = f"casename"
        
        for _ in range(4-len(str(i+1))):
            str_subpath += "0"
        str_subpath += str(i+1)
        os.makedirs(os.path.join(input_folder, str_subpath), exist_ok=True)
        save_path = os.path.join(input_folder, str_subpath, f.filename)
        f.save(save_path)
    try:
        threading.Thread(target=run_docker, args=(input_folder, output_folder)).start()
        return jsonify({
            "uuid": job_id
        })
    except docker.errors.ContainerError as e:
        return f"Docker error: {e.stderr.decode()}", 500
    except Exception as ex:
        return f"Error running container: {str(ex)}", 500
    
@app.route("/status/<job_id>")
def status(job_id):
    inputs_path = f"{PARENT_DIR}/{job_id}/inputs"
    outputs_path = f"{PARENT_DIR}/{job_id}/outputs"
    if not os.path.exists(outputs_path):
        return f"{outputs_path} not found", 404
    
    i_folders = [name for name in os.listdir(inputs_path) if os.path.isdir(os.path.join(inputs_path, name))]
    o_folders = [name for name in os.listdir(outputs_path) if os.path.isdir(os.path.join(outputs_path, name))]
    
    if (len(o_folders) == 0 or len(o_folders) != len(i_folders)):
        return jsonify({
            "finished": False
        })
        
    for name in o_folders:
        subfolder_path = os.path.join(outputs_path, name)
        entries = os.listdir(subfolder_path)
        has_file = any(os.path.isfile(os.path.join(subfolder_path, e)) for e in entries)
        if not has_file:
            return jsonify({
                "finished": False
            })
    
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, "w", zipfile.ZIP_DEFLATED) as zf:
        for dirpath, _, filenames in os.walk(outputs_path):
            for filename in filenames:
                print(filename)
                abs_path = os.path.join(dirpath, filename)
                rel_path = os.path.relpath(abs_path, outputs_path)
                zf.write(abs_path, arcname=rel_path)
        
    memory_file.seek(0)
    
    shutil.rmtree(f"{PARENT_DIR}/{job_id}")
    
    return send_file(
        memory_file,
        download_name="segmentations.zip",
        as_attachment=True,
        mimetype="application/zip"
    )

            