"use client";
import {
	ActionIcon,
	Group,
	Menu,
	NativeSelect,
	Paper,
	Slider,
	Stack,
	Text,
} from "@mantine/core";
import {
	IconBackground,
	IconEye,
	IconFile,
	IconLink,
	IconMenu,
	IconScissors,
} from "@tabler/icons-react";
import React, { useEffect, useRef, useState } from "react";
import { capitalize } from "../(helpers)/helper";
import { Interactions, NiftiFile } from "../viewer/page";
import CanvasCompositeViewer, { Coords } from "./CanvasCompositeViewer";
import FBComponent from "./FBComponent";

interface Props {
	currentFileIdx: number;
	files: NiftiFile[];
	defaultAngle: string;
	defaultColor: string;
	linked: boolean;
	parentProgress: number;
	segmentType: Interactions | null;
	segmentPositive:boolean;
	setLinked: React.Dispatch<React.SetStateAction<boolean>>;
	setCurrentFileIdx: React.Dispatch<React.SetStateAction<number>>;
	setDefaultAngle: React.Dispatch<React.SetStateAction<string>>;
	setParentProgress: React.Dispatch<React.SetStateAction<number>>;
	setCoords: React.Dispatch<React.SetStateAction<Coords | null>>;
	setColor: React.Dispatch<React.SetStateAction<string>>;
	setCoordFIdx: React.Dispatch<React.SetStateAction<number>>;
	setFiles: React.Dispatch<React.SetStateAction<NiftiFile[]>>;
	setCoordAngle: React.Dispatch<React.SetStateAction<string>>;
	setSegmentType: React.Dispatch<React.SetStateAction<Interactions | null>>;
	setSegmentPositive: React.Dispatch<React.SetStateAction<boolean>>;
}

interface Mapping {
	[key: string]: number;
}

const angleMapping: Mapping = {
	axial: 2,
	sagittal: 0,
	coronal: 1,
};

function DisplayComponent({
	currentFileIdx,
	files,
	defaultAngle,
	defaultColor,
	linked,
	parentProgress,
	segmentPositive,
	segmentType,
	setLinked,
	setCurrentFileIdx,
	setParentProgress,
	setDefaultAngle,
	setColor,
	setCoords,
	setCoordFIdx,
	setFiles,
	setCoordAngle,
	setSegmentType,
	setSegmentPositive
}: Props) {
	const [progress, setProgress] = useState<number>(50);

	const [base64Img, setBase64Img] = useState<string>("");
	const [foregroundBase64Img, setForegroundBase64Img] = useState<
		string | undefined
	>();

	const [segmentationBase64Img, setSegmentationBase64Img] = useState<string | undefined>();

	const [foregroundCurrentFileIdx, setForegroundCurrentFileIdx] =
		useState<number>(-1);
	const [localCurrentFileIdx, setLocalCurrentFileIdx] =
		useState<number>(currentFileIdx);

	const [angle, setAngle] = useState<string>(defaultAngle);
	const [mm, setMm] = useState<number>(0);

	const [backgroundOpacity, setBackgroundOpacity] = useState<number>(0);

	useEffect(() => {
		if (!files[localCurrentFileIdx].slices) return;
		const numSlices =
			files[localCurrentFileIdx].slices[angleMapping[angle]].length;
		const sliceIdx = Math.round((progress / 100) * numSlices);
		let idx = sliceIdx;
		if (angle == "sagittal") {
			idx = numSlices - sliceIdx;
		}
		if (
			!files[localCurrentFileIdx].spacing ||
			!files[localCurrentFileIdx].center
		)
			return;

		setMm(
			parseFloat(
				(
					(sliceIdx - numSlices / 2) *
						files[localCurrentFileIdx].spacing[angleMapping[angle]] +
					files[localCurrentFileIdx].center[angleMapping[angle]]
				).toFixed(3)
			)
		);

		setBase64Img(files[localCurrentFileIdx].slices[angleMapping[angle]][idx]);

		if (files[localCurrentFileIdx].segmentation && files[localCurrentFileIdx].segmentation[angleMapping[angle]].length !== 0) {
			setSegmentationBase64Img(files[localCurrentFileIdx].segmentation[angleMapping[angle]][idx]);
		}

		if (foregroundCurrentFileIdx == -1) {
			setForegroundBase64Img(undefined);
			return;
		}
		if (!files[foregroundCurrentFileIdx].slices) return;
		setForegroundBase64Img(
			files[foregroundCurrentFileIdx].slices[angleMapping[angle]][idx]
		);
	}, [progress, localCurrentFileIdx, files, angle, foregroundCurrentFileIdx]);

	useEffect(() => {
		setLocalCurrentFileIdx(currentFileIdx);
	}, [currentFileIdx]);

	useEffect(() => {
		setAngle(defaultAngle);
	}, [defaultAngle]);

	useEffect(() => {
		if (linked && progress !== parentProgress) {
			setProgress(parentProgress);
		}
	}, [parentProgress, linked, progress]);

	const currentFile = files[currentFileIdx];
	useEffect(() => {
		if (!currentFile.slices) return;
		const numSlices = currentFile.slices[angleMapping[angle]].length;
		let idx = Math.round((progress / 100) * numSlices);
		if (angle == "sagittal") {
			idx = numSlices - idx;
		}

		const timer = setTimeout(async () => {
			const res = await fetch("http://localhost:5000/slice_voxels", {
				method: "POST",
				body: JSON.stringify({
					file_id: currentFile.file_id,
					index: idx,
					axis: angleMapping[angle],
				}),
				headers: {
					"Content-Type": "application/json",
				},
			});
			if (!res.ok) throw new Error(`Status: ${res.status}`);

			const data = await res.json();
			setFiles((files) => {
				const newFiles = [...files];
				if (!newFiles[localCurrentFileIdx].volume) {
					newFiles[localCurrentFileIdx].volume = [{}, {}, {}];
				}
				newFiles[localCurrentFileIdx].volume[angleMapping[angle]][idx] =
					data.voxels;
				return newFiles;
			});
		}, 100);

		return () => clearTimeout(timer);
	}, [progress, angle, localCurrentFileIdx, setFiles, currentFile]);

	const [_scale, setScale] = useState(1);
	const minScale = 0.4;
	const maxScale = 3;
	const interactions: Interactions[] = ["Point", "Scribble", "Bounding Box", "Lasso"];

	const containerRef = useRef<HTMLDivElement>(null);

	const handleWheel = (e: React.WheelEvent) => {
		e.preventDefault();

		const delta = e.deltaY;

		// Zoom out if delta > 0, zoom in if delta < 0
		setScale((prev) => {
			let nextScale = prev - delta * 0.001; // Adjust zoom speed here
			if (nextScale < minScale) nextScale = minScale;
			if (nextScale > maxScale) nextScale = maxScale;
			return nextScale;
		});
	};


	function SelectorFile() {
		const mapping: Record<string, number> = Object.fromEntries(
			files.map((value, index) => [value.file.name, index])
		);
		return (
			<NativeSelect
				value={files[localCurrentFileIdx].file.name}
				data={files.map((val) => val.file.name)}
				onChange={(event) => {
					setLocalCurrentFileIdx(mapping[event.currentTarget.value]);
					if (linked) {
						setCurrentFileIdx(mapping[event.currentTarget.value]);
					}
				}}
				w="10rem"
			/>
		);
	}
	function SelectorView() {
		return (
			<NativeSelect
				value={capitalize(angle)}
				data={["Axial", "Coronal", "Sagittal"]}
				onChange={(event) => {
					setAngle(event.currentTarget.value.toLowerCase());
					if (linked) {
						setDefaultAngle(event.currentTarget.value.toLowerCase());
					}
				}}
				w="10rem"
			/>
		);
	}

	return (
		<>
			<div>
				<Stack gap="0" w="100%">
					<Paper radius="0" bg={defaultColor} p="md">
						<Group>
							<Menu trigger="click-hover" closeDelay={400}>
								<Menu.Target>
									<ActionIcon variant="subtle">
										<IconMenu />
									</ActionIcon>
								</Menu.Target>
								<Menu.Dropdown p="md">
									<Menu.Item
										leftSection={<IconLink size={14} />}
										bg={linked ? "var(--mantine-color-gray-2)" : "white"}
										onClick={() => setLinked((link) => !link)}
									>
										Link slices
									</Menu.Item>
									<Menu.Sub>
										<Menu.Sub.Target>
											<Menu.Sub.Item leftSection={<IconEye size={14} />}>
												Change View
											</Menu.Sub.Item>
										</Menu.Sub.Target>
										<Menu.Sub.Dropdown p="md">
											<Menu.Sub.Item component={SelectorView}></Menu.Sub.Item>
										</Menu.Sub.Dropdown>
									</Menu.Sub>
									<Menu.Sub>
										<Menu.Sub.Target>
											<Menu.Sub.Item leftSection={<IconFile size={14} />}>
												Change File
											</Menu.Sub.Item>
										</Menu.Sub.Target>
										<Menu.Sub.Dropdown p="md">
											<Menu.Sub.Item component={SelectorFile}></Menu.Sub.Item>
										</Menu.Sub.Dropdown>
									</Menu.Sub>
									<Menu.Sub>
										<Menu.Sub.Target>
											<Menu.Sub.Item leftSection={<IconBackground size={14} />}>
												Foreground/Background
											</Menu.Sub.Item>
										</Menu.Sub.Target>
										<Menu.Sub.Dropdown p="md">
											<Menu.Sub.Item
												component={FBComponent}
												files={files}
												setLocalCurrentFileIdx={setLocalCurrentFileIdx}
												localCurrentFileIdx={localCurrentFileIdx}
												linked={linked}
												setCurrentFileIdx={setCurrentFileIdx}
												setForegroundCurrentFileIdx={
													setForegroundCurrentFileIdx
												}
												foregroundCurrentFileIdx={foregroundCurrentFileIdx}
												setBackgroundOpacity={setBackgroundOpacity}
												backgroundOpacity={backgroundOpacity}
											></Menu.Sub.Item>
										</Menu.Sub.Dropdown>
									</Menu.Sub>
									<Menu.Sub>
										<Menu.Sub.Target>
											<Menu.Sub.Item leftSection={<IconScissors size={14} />}>
												Segment (nnInteractive)
											</Menu.Sub.Item>
										</Menu.Sub.Target>
										<Menu.Sub.Dropdown p="md">
											{/* <Menu.Item p="0"> */}
											<Paper
												bg={
													segmentPositive
														? "var(--mantine-color-green-2)"
														: "var(--mantine-color-red-2)"
												}
												onClick={() => {
													setSegmentPositive((val) => !val);
												}}
												pl="sm"
												pr="sm"
												pt="0.4rem"
												pb="0.4rem"
												fz="sm"
												mb="0.2rem"
												style={{ cursor: "pointer" }}
											>
												{segmentPositive ? "Add" : "Remove"}
											</Paper>
											{/* </Menu.Item> */}
											{interactions.map((val, idx) => {
												return (
											<Menu.Item
												bg={segmentType == val ? "var(--mantine-color-gray-2)" : "white"}
												onClick={() => setSegmentType(val)}
												key={idx}
											>
												{`${val} interaction`} 
											</Menu.Item>
												)
											})}
											
										</Menu.Sub.Dropdown>
									</Menu.Sub>
								</Menu.Dropdown>
							</Menu>
							<Text>{defaultColor[0].toUpperCase()}</Text>
							<Slider
								value={progress}
								onChange={(e) => {
									setProgress(e);
									if (linked && e !== parentProgress) {
										setParentProgress(e);
									}
								}}
								label={null}
								w="60%"
								step={
									files[currentFileIdx].slices
										? 100 /
										  files[currentFileIdx].slices[angleMapping[angle]].length
										: 1
								}
							/>
							<Text>{`${
								angle == "axial" ? "S" : angle == "sagittal" ? "L" : "A"
							}:  ${mm}mm`}</Text>
						</Group>
					</Paper>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							background: "black",
							height: "35vh",
							width: "100%",
							overflow: "hidden",
							position: "relative",
						}}
						ref={containerRef}
						onWheel={handleWheel}
					>
						<CanvasCompositeViewer
							foregroundBase64={foregroundBase64Img}
							backgroundBase64={base64Img}
							segmentationBase64={segmentationBase64Img}
							files={files}
							angle={angle}
							currentFileIdx={currentFileIdx}
							backgroundOpacity={backgroundOpacity}
							setCoords={setCoords}
							setColor={() => setColor(defaultColor)}
							progress={progress}
							setForegroundCurrentFileIdx={() =>
								setCoordFIdx(foregroundCurrentFileIdx)
							}
							setCoordAngle={() => {
								setCoordAngle(angle);
							}}
							setFiles={setFiles}
							segmentType={segmentType}
							segmentPositive={segmentPositive}
						/>
						{/* <Image
							src={`data:image/png;base64,${base64Img}`}
							alt={"Slice image"}
							fit="contain"
							w="100%"
							h="100%"
							style={{
								transform: `scale(${scale})`,
								transition: "transform 0.1s ease-out",
								transformOrigin: "center center",
								userSelect: "none",
								pointerEvents: "none",
								position: "absolute",
								top: "0",
								left: "0",
							}}
							opacity={1-Math.pow(backgroundOpacity, 100)}
						/>
						<Image
							src={`data:image/png;base64,${foregroundBase64Img}`}
							alt={"Slice image"}
							fit="contain"
							w="100%"
							h="100%"
							style={{
								transform: `scale(${scale})`,
								transition: "transform 0.1s ease-out",
								transformOrigin: "center center",
								userSelect: "none",
								pointerEvents: "none",
								position: "absolute",
								top: "0",
								left: "0",
							}}
							opacity={backgroundOpacity}
						/> */}
					</div>
				</Stack>
			</div>
		</>
	);
}

export default DisplayComponent;
