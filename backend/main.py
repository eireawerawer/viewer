import os
import torch
import SimpleITK as sitk
import cv2
import numpy as np
import time
from huggingface_hub import snapshot_download 
import nibabel as nib
from dotenv import load_dotenv

REPO_ID = "nnInteractive/nnInteractive"
MODEL_NAME = "nnInteractive_v1.0" 
DOWNLOAD_DIR = "./temp" 

download_path = snapshot_download(
    repo_id=REPO_ID,
    allow_patterns=[f"{MODEL_NAME}/*"],
    local_dir=DOWNLOAD_DIR
)

from nnInteractive.inference.inference_session import nnInteractiveInferenceSession

load_dotenv()

session = nnInteractiveInferenceSession(
    device=torch.device("cuda:0"),
    use_torch_compile=False, 
    verbose=True,
    torch_n_threads=os.cpu_count(),
    do_autozoom=True,  
    use_pinned_memory=True,
)

model_path = os.path.join(DOWNLOAD_DIR, MODEL_NAME)
session.initialize_from_trained_model_folder(model_path)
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

# Valinii_path = os.path.join(UPLOAD_DIR, file_id)
start_time = time.time()
img = nib.load("./viewer_uploads/tmp_95v0r4n.nii.gz")
data = img.get_fdata()
affine = img.affine
spacing = np.sqrt((affine[:3, :3] ** 2).sum(axis=0))
img_data = np.transpose(data, (2, 1, 0))
img_data = np.expand_dims(data, axis=0)

session.set_image(img_data)
if img_data.ndim != 4:
    raise ValueError("Input image must be 4D with shape (1, x, y, z)")

session.set_image(img_data)

target_tensor = torch.zeros(img_data.shape[1:], dtype=torch.uint8)  
# update segmentation mask to buffer
session.set_target_buffer(target_tensor)

# include interaction for positive/negative prompt
session.add_point_interaction([250, 182, 46], include_interaction=True)
results = session.target_buffer.clone()

session.set_target_buffer(torch.zeros(img_data.shape[1:], dtype=torch.uint8))
session.reset_interactions() 

end_time = time.time()
print(f"Time for result: {end_time - start_time}")

arr = np.clip(results, 0, 1)
arr = (arr * 255).astype(np.uint8)
res = []
for z in range(arr.shape[0]):
    base64, aspect_ratio = process_slice(arr, [1, 1, 1], 0, z, None, False)
res.append(base64)
final_time = time.time()
print(f"Time for images: {final_time - start_time}")