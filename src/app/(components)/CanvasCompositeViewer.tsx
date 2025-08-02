"use client";
import React, { useEffect, useRef, useState } from "react";
import { roundDigits } from "../(helpers)/helper";
import { NiftiFile } from "../viewer/page";

interface Mapping {
	[key: string]: number;
}
type Point = [number, number];

type Shape = {
	type: "Bounding Box" | "Lasso" | "Scribble" | "Point";
	points: Point[];
};

export type Coords = {
	pixel: [number, number, number];
	world: [number, number, number];
};
// TODO mapping and menu selectors into one file

type Props = {
	backgroundBase64: string;
	foregroundBase64: string | undefined;
	segmentationBase64: string | undefined;
	files: NiftiFile[];
	angle: string;
	currentFileIdx: number;
	backgroundOpacity: number;
	progress: number;
	segmentType: "Bounding Box" | "Lasso" | "Scribble" | "Point" | null;
	segmentPositive: boolean;
	setCoords: React.Dispatch<React.SetStateAction<Coords | null>>;
	setFiles: React.Dispatch<React.SetStateAction<NiftiFile[]>>
	setColor: () => void;
	setForegroundCurrentFileIdx: () => void;
	setCoordAngle: () => void;
};
// setColorrtype might be bad lol

const angleMapping: Mapping = {
	axial: 2,
	sagittal: 0,
	coronal: 1,
};

export default function CanvasCompositeViewer({
	backgroundBase64,
	foregroundBase64,
	segmentationBase64,
	backgroundOpacity,
	files,
	angle,
	currentFileIdx,
	progress,
	segmentType,
	segmentPositive,
	setCoords,
	setColor,
	setForegroundCurrentFileIdx,
	setCoordAngle,
	setFiles
}: Props) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const [scale, setScale] = useState(1);
	// const [size, setSize] = useState({ width: 0, height: 0 });
	const [isDrawing, setIsDrawing] = useState<boolean>(false);
	const [currentShape, setCurrentShape] = useState<Shape | null>(null);
	const [canInteract, setCanInteract] = useState<boolean>(true);

	const imagesRef = useRef<{
		bgImg?: HTMLImageElement;
		fgImg?: HTMLImageElement;
		segmentationImg?: HTMLImageElement;
	}>({});



	// useEffect(() => {
	// 	const canvas = canvasRef.current;
	// 	if (!canvas) return;

	// 	canvas.width = size.width;
	// 	canvas.height = size.height;

	// 	const ctx = canvas.getContext("2d");
	// 	if (!ctx) return;
	// }, [size]);

	const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
		event.preventDefault();
		const delta = -event.deltaY;
		const factor = 0.015;
		setScale((prev) => {
			let next = prev + (delta > 0 ? factor : -factor);
			next = Math.min(2, Math.max(0.25, next));
			return next;
		});
	};

	const handleInteraction = async () => {
		// BBOX_COORDINATES = [[30, 80], [40, 100], [10, 11]]  # X: 30-80, Y: 40-100, Z: slice 10
		// session.add_bbox_interaction(BBOX_COORDINATES, include_interaction=True)

		// # - A 3D image of the same shape as img where one slice (any axis-aligned orientation) contains a hand-drawn scribble.
		// # - Background must be 0, and scribble must be 1.
		// # - Use session.preferred_scribble_thickness for optimal results.
		if (!segmentType || !currentShape || !canInteract) return;
		let interaction;
		const p1 = getCoordinates(
			canvasRef,
			currentShape.points[0][0],
			currentShape.points[0][1]
		);
		if (!p1) return;
		const w1 = p1[0].map((val) => Math.round(val));
		const otherAxes = [0, 1, 2].filter((i) => i !== angleMapping[angle]);

		if (segmentType == "Bounding Box") {
			const p2 = getCoordinates(
				canvasRef,
				currentShape.points[1][0],
				currentShape.points[1][1]
			);
			if (!p2) return;
			const w2 = p2[0].map((val) => Math.round(val));
			// pixel coords
			const x0 = Math.min(w1[otherAxes[0]], w2[otherAxes[0]]);
			const x1 = Math.max(w1[otherAxes[0]], w2[otherAxes[0]]);
			const y0 = Math.min(w1[otherAxes[1]], w2[otherAxes[1]]);
			const y1 = Math.max(w1[otherAxes[1]], w2[otherAxes[1]]);
			interaction = [
				[x0, x1],
				[y0, y1],
			];
			interaction.splice(angleMapping[angle], 0, [
				w1[angleMapping[angle]],
				w1[angleMapping[angle]] + 1,
			]);
		} else if (segmentType == "Point") {
			interaction = [w1[otherAxes[0]], w1[otherAxes[1]]];
			interaction.splice(angleMapping[angle], 0, w1[angleMapping[angle]]);
		} else {
			interaction = currentShape.points.map((val) => {
				const point = getCoordinates(canvasRef, val[0], val[1]);
				if (!point) return;
				return point[0].map((val) => Math.round(val));
			});
			interaction = interaction.filter((val) => val !== undefined);
		}
		const res = await fetch("http://localhost:5000/interact", {
			method: "POST",
			body: JSON.stringify({
				file_id: files[currentFileIdx].file_id,
				type: [segmentType, segmentPositive],
				interaction: interaction,
				spacing: files[currentFileIdx].spacing,
				angle: angleMapping[angle],
			}),
			headers: {
				"Content-Type": "application/json",
			},
		});
		if (!res.ok) throw new Error(`Status: ${res.status}`);

		const data = await res.json();
		console.log(data)
		setFiles((files) => {
			const newFiles = [...files];
			newFiles[currentFileIdx].segmentation = [[], [], []];
			newFiles[currentFileIdx].segmentation[angleMapping[angle]] = data;
			return newFiles;
		})
		
	};
	const getMousePos = (e: React.MouseEvent) => {
		if (!canvasRef.current) return;
		const rect = canvasRef.current.getBoundingClientRect();
		return {
			x: e.clientX - rect.left,
			y: e.clientY - rect.top,
		};
	};

	const handleMouseDown = (e: React.MouseEvent) => {
		const pos = getMousePos(e);
		if (!pos) return;
		if (segmentType === "Bounding Box") {
			setIsDrawing(true);
			setCurrentShape({
				type: "Bounding Box",
				points: [
					[pos.x, pos.y],
					[pos.x, pos.y],
				],
			});
		}

		if (segmentType === "Lasso" || segmentType === "Scribble") {
			setIsDrawing(true);
			setCurrentShape({ type: segmentType, points: [[pos.x, pos.y]] });
		}
	};

	const handleMouseMove2 = (e: React.MouseEvent) => {
		const pos = getMousePos(e);
		if (!isDrawing || !pos) return;

		if (segmentType === "Bounding Box") {
			setCurrentShape((prev) => {
				if (!prev || !prev.points[0])
					return {
						type: "Bounding Box",
						points: [
							[pos.x, pos.y],
							[pos.x, pos.y],
						],
					};
				const arr = prev.points;
				arr[1] = [pos.x, pos.y];
				return {
					type: "Bounding Box",
					points: arr,
				};
			});
		}

		if (segmentType === "Lasso" || segmentType === "Scribble") {
			setCurrentShape((prev) => {
				const arr: Point[] = prev
					? [...prev.points, [pos.x, pos.y]]
					: [[pos.x, pos.y]];
				return {
					type: segmentType,
					points: arr,
				};
			});
		}
	};

	const handleMouseUp = async () => {
		if (!isDrawing) return;
		// if (segmentType === "Lasso") {
		// 	setCurrentShape((prev) => {
		// 		if (!prev) return null;
		// 		return {
		// 			type: segmentType,
		// 			points: [...prev.points, prev.points[0]],
		// 		};
		// 	});
		// }
		if (!segmentType) return;
		// setCanInteract(false);
		await handleInteraction();
		// setCanInteract(true);
		// setCurrentShape(null);
		setIsDrawing(false);
	};

	const handleClick = async (e: React.MouseEvent) => {
		if (!segmentType) return;
		if (segmentType === "Point") {
			const pos = getMousePos(e);
			if (!pos) return;

			setCurrentShape({
				type: "Point",
				points: [[pos.x, pos.y]],
			});
			console.log(currentShape)
		}
		// setCanInteract(false);

		await handleInteraction();
		// setCanInteract(true);
		// setCurrentShape(null);
		setIsDrawing(false);
	};

	const getCoordinates = (
		canvasRef: React.RefObject<HTMLCanvasElement | null>,
		mouseX: number,
		mouseY: number
	) => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const x = mouseX;
		const y = mouseY;

		const cx = canvas.width / 2;
		const cy = canvas.height / 2;
		const px = (x - cx) / scale + cx;
		const py = (y - cy) / scale + cy;
		// const ctx = canvas.getContext("2d");
		// if (!ctx) return;
		// ctx.beginPath();
		// ctx.arc(px, py, 5, 0, 2 * Math.PI);
		// ctx.stroke();

		if (
			!files[currentFileIdx].spacing ||
			!files[currentFileIdx].center ||
			!files[currentFileIdx].slices ||
			!files[currentFileIdx].shape
		)
			return;

		const otherAxes = [0, 1, 2].filter((i) => i !== angleMapping[angle]);
		const shape = [...files[currentFileIdx].shape];
		const centerVoxel = shape.map((s) => s / 2);

		const voxelX = px * (shape[otherAxes[0]] / canvas.width);
		const beginVoxelY = py * (shape[otherAxes[1]] / canvas.height);
		const voxelY = shape[otherAxes[1]] - beginVoxelY;

		const spacing = [...files[currentFileIdx].spacing];
		const origin = [...files[currentFileIdx].center];

		const numSlices = files[currentFileIdx].slices[angleMapping[angle]].length;
		const idx = Math.round((progress / 100) * numSlices) + 1;

		const pixel: [number, number, number] = [
			roundDigits(voxelX, 3),
			roundDigits(voxelY, 3),
			0,
		];
		const world: [number, number, number] = [
			roundDigits(
				origin[otherAxes[0]] +
					(voxelX - centerVoxel[otherAxes[0]]) * spacing[otherAxes[0]],
				3
			),
			roundDigits(
				origin[otherAxes[1]] +
					(voxelY - centerVoxel[otherAxes[1]]) * spacing[otherAxes[1]],
				3
			),
			0,
		];

		let coordAngle = idx - 1;
		if (angle == "sagittal") {
			coordAngle = numSlices - coordAngle;
		}

		pixel.splice(angleMapping[angle], 0, coordAngle).pop();
		world
			.splice(
				angleMapping[angle],
				0,
				roundDigits(
					(idx - 1 - numSlices / 2) * spacing[angleMapping[angle]] +
						origin[angleMapping[angle]],
					3
				)
			)
			.pop();

		return [pixel, world];
	};

	const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;

		const data = getCoordinates(canvasRef, x, y);
		if (!data) return;
		const pixel: [number, number, number] = data[0];
		const world: [number, number, number] = data[1];
		setCoords({ pixel, world });
		setColor();
		setForegroundCurrentFileIdx();
		setCoordAngle();
	};

	useEffect(() => {
	const canvas = canvasRef.current;
	const container = containerRef.current;
	if (!canvas || !container) return;

	const ctx = canvas.getContext("2d");
	if (!ctx) return;

	const loadImage = (base64: string): Promise<HTMLImageElement> => {
		return new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = reject;
			img.src = `data:image/png;base64,${base64}`;
		});	
	};

	let isCancelled = false;

	const draw = () => {
		if (isCancelled) return;
		const { bgImg, fgImg, segmentationImg } = imagesRef.current;
		const w = canvas.width;
		const h = canvas.height;

		ctx.clearRect(0, 0, w, h);

		ctx.save();
		ctx.translate(w / 2, h / 2);
		ctx.scale(scale, scale);
		ctx.translate(-w / 2, -h / 2);

		if (bgImg) ctx.drawImage(bgImg, 0, 0, w, h);

		const blendLayer = fgImg || segmentationImg;

		if (blendLayer) {
			const bgData = ctx.getImageData(0, 0, w, h);
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(blendLayer, 0, 0, w, h);
			const fgData = ctx.getImageData(0, 0, w, h);

			const blended = ctx.createImageData(w, h);
			const alpha = Math.pow(backgroundOpacity, 1.2);
			for (let i = 0; i < bgData.data.length; i += 4) {
				for (let j = 0; j < 3; j++) {
					blended.data[i + j] = Math.round(
						(1 - alpha) * bgData.data[i + j] +
							alpha * Math.min(fgData.data[i + j] * 1.5, 255)
					);
				}
				blended.data[i + 3] = 255;
			}
			ctx.putImageData(blended, 0, 0);
		}

		ctx.globalAlpha = 1;
		ctx.restore();

		[currentShape].forEach((shape) => {
			if (!shape) return;
			ctx.beginPath();
			ctx.strokeStyle = segmentPositive ? "green" : "red";
			ctx.fillStyle = segmentPositive ? "green" : "red";
			ctx.lineWidth = 2;

			if (shape.type === "Bounding Box") {
				const [x0, y0] = shape.points[0];
				const [x1, y1] = shape.points[1];
				ctx.rect(x0, y0, x1 - x0, y1 - y0);
				ctx.stroke();
			}

			if (shape.type === "Lasso" || shape.type === "Scribble") {
				const pts = shape.points;
				ctx.moveTo(pts[0][0], pts[0][1]);
				pts.forEach(([x, y]) => ctx.lineTo(x, y));
				if (shape.type === "Lasso") ctx.closePath();
				ctx.stroke();
			}

			if (shape.type === "Point") {
				const [x, y] = shape.points[0];
				ctx.arc(x, y, 3, 0, 2 * Math.PI);
				ctx.fill();
			}
		});
	};

	const handleResize = () => {
		canvas.width = container.clientWidth;
		canvas.height = container.clientHeight;
		draw(); // Draw only if images already loaded
	};

	const loadAndDraw = async () => {
		const bgImg = await loadImage(backgroundBase64);
		const fgImg = foregroundBase64 ? await loadImage(foregroundBase64) : undefined;
		const segmentationImg = segmentationBase64 ? await loadImage(segmentationBase64) : undefined;

		imagesRef.current = { bgImg, fgImg, segmentationImg };

		canvas.width = container.clientWidth;
		canvas.height = container.clientHeight;
		draw();
	};

	window.addEventListener("resize", handleResize);
	loadAndDraw();

	return () => {
		isCancelled = true;
		window.removeEventListener("resize", handleResize);
	};
}, [
	backgroundBase64,
	foregroundBase64,
	segmentationBase64,
	backgroundOpacity,
	scale,
	currentShape,
	segmentPositive,
]);

	// if (currentFileIdx == -1 || !files[currentFileIdx]) return null;

	return (
		<div
			ref={containerRef}
			style={{ width: "100%", height: "100%", display: "flex" }}
		>
			<canvas
				ref={canvasRef}
				width="100%"
				height="100%"
				onWheel={(e) => {
					if (!canInteract) return;
					handleWheel(e);
				}}
				onMouseMove={(e) => {
					if (!canInteract) return;
					handleMouseMove(e);
					handleMouseMove2(e);
				}}
				style={{
					position: "absolute",
					top: 0,
					left: 0,
					border: "1px solid #aaa",
					// cursor: "crosshair",
				}}
				onMouseDown={(e) => {
					if (!canInteract) return;
					handleMouseDown(e);
				}}
				onMouseUp={() => {
					if (!canInteract) return;
					handleMouseUp();
				}}
				onClick={(e) => {
					if (!canInteract) return;
					handleClick(e);
				}}
			/>

			{/* {coords && (
				<div style={{ fontFamily: "monospace", width: "20%" }}>
					Pixel: ({coords.pixel[0].toFixed(1)}, {coords.pixel[1].toFixed(1)})
					<br />
					World: ({coords.world[0].toFixed(2)} mm, {coords.world[1].toFixed(2)}{" "}
					mm)
				</div>
			)} */}
		</div>
	);
}
