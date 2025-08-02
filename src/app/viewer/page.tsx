"use client";
import { Grid, Loader, Stack, Title } from "@mantine/core";
import { useEffect, useState } from "react";
import { Coords } from "../(components)/CanvasCompositeViewer";
import CoordinatesDisplay from "../(components)/CoordinatesDisplay";
import DisplayComponent from "../(components)/DisplayComponent";
import FileComponent from "../(components)/FileComponent";
import styles from "./page.module.css";

export type NiftiFile = {
	file: File;
	processed: boolean;
	slices: [string[], string[], string[]] | undefined;
	segmentation: [string[], string[], string[]] | undefined;
	spacing: [number, number, number] | undefined;
	center: [number, number, number] | undefined;
	HU: {
		slope: number;
		intercept: number;
	};
	file_id: string;
	volume:
		| [
				Record<number, number[][]>,
				Record<number, number[][]>,
				Record<number, number[][]>
		  ]
		| undefined;
	shape: [number, number, number] | undefined;
};

export type HounsfieldUnits = {
	slope: number;
	intercept: number;
};

export type Interactions = "Bounding Box" | "Lasso" | "Scribble" | "Point";

export default function Page() {
	const [currentFileIdx, setCurrentFileIdx] = useState<number>(0);
	const [foregroundCurrentFileIdx, setForegroundCurrentFileIdx] =
		useState<number>(0);
	const [files, setFiles] = useState<NiftiFile[]>([]);
	const [linked, setLinked] = useState<boolean>(false);
	const [angle, setAngle] = useState<string>("axial");
	const [progress, setProgress] = useState<number>(50);
	const [coords, setCoords] = useState<Coords | null>(null);
	const [color, setColor] = useState<string>("");
	const [coordAngle, setCoordAngle] = useState<string>("axial");
	const [loading, setLoading] = useState<boolean>(false);
	const [segmentType, setSegmentType] = useState<Interactions | null>(null);
	const [segmentPositive, setSegmentPositive] = useState<boolean>(true);

	useEffect(() => {
		if (files.length == 0) return;
		const currentFile = files[currentFileIdx];
		if (!currentFile || currentFile.processed) return;
		const formData = new FormData();
		formData.append("file", currentFile.file);

		async function processSlices(formData: FormData) {
			setLoading(true);
			try {
				const res = await fetch("http://localhost:5000/processNiftiFile", {
					method: "POST",
					body: formData,
				});
				if (!res.ok) throw new Error(`Status: ${res.status}`);

				const data = await res.json();
				setFiles((files) => {
					const newFiles = [...files];
					newFiles[currentFileIdx].slices = data.slices;
					newFiles[currentFileIdx].spacing = data.spacing;
					newFiles[currentFileIdx].processed = true;
					newFiles[currentFileIdx].center = data.center;
					newFiles[currentFileIdx].HU = data.HU;
					newFiles[currentFileIdx].file_id = data.file_id;
					newFiles[currentFileIdx].shape = data.shape;
					console.log(newFiles[currentFileIdx].shape);
					return newFiles;
				});
			} catch (error) {
				console.error("Error fetching data: ", error);
			}
			setLoading(false);
		}

		processSlices(formData);
	}, [currentFileIdx, files]);

	return (
		<>
			<div className={styles.page}>
				<Stack>
					<Title>Nifti Viewer</Title>
					<div className={styles.container}>
						<FileComponent
							setCurrentFileIdx={setCurrentFileIdx}
							setFiles={setFiles}
							files={files}
						/>
						{files.length == 0 || !files[currentFileIdx].processed ? (
							loading ? (
								<div style={{ width: "80vw", display: "flex", alignItems: "center", justifyContent: "center" }}>
									<Loader />
								</div>
							) : null
						) : (
							<Grid w="80vw">
								<Grid.Col span={6}>
									<DisplayComponent
										segmentPositive={segmentPositive}
										defaultColor="red"
										segmentType={segmentType}
										parentProgress={progress}
										currentFileIdx={currentFileIdx}
										files={files}
										defaultAngle={linked ? angle : "axial"}
										linked={linked}
										setDefaultAngle={setAngle}
										setLinked={setLinked}
										setCurrentFileIdx={setCurrentFileIdx}
										setSegmentPositive={setSegmentPositive}
										setParentProgress={setProgress}
										setCoords={setCoords}
										setColor={setColor}
										setSegmentType={setSegmentType}
										setCoordFIdx={setForegroundCurrentFileIdx}
										setCoordAngle={setCoordAngle}
										setFiles={setFiles}
									/>
								</Grid.Col>
								<Grid.Col span={6}>
									<CoordinatesDisplay
										coords={coords}
										files={files}
										color={color}
										currentFileIdx={currentFileIdx}
										foregroundCurrentFileIdx={foregroundCurrentFileIdx}
										angle={coordAngle}
									/>
								</Grid.Col>
								<Grid.Col span={6}>
									<DisplayComponent
										segmentPositive={segmentPositive}
										defaultColor="yellow"
										segmentType={segmentType}
										parentProgress={progress}
										currentFileIdx={currentFileIdx}
										files={files}
										defaultAngle={linked ? angle : "sagittal"}
										linked={linked}
										setDefaultAngle={setAngle}
										setLinked={setLinked}
										setCurrentFileIdx={setCurrentFileIdx}
										setSegmentPositive={setSegmentPositive}
										setParentProgress={setProgress}
										setCoords={setCoords}
										setColor={setColor}
										setSegmentType={setSegmentType}
										setCoordFIdx={setForegroundCurrentFileIdx}
										setCoordAngle={setCoordAngle}
										setFiles={setFiles}
									/>
								</Grid.Col>
								<Grid.Col span={6}>
									<DisplayComponent
										segmentPositive={segmentPositive}
										defaultColor="green"
										segmentType={segmentType}
										parentProgress={progress}
										currentFileIdx={currentFileIdx}
										files={files}
										defaultAngle={linked ? angle : "coronal"}
										linked={linked}
										setDefaultAngle={setAngle}
										setLinked={setLinked}
										setCurrentFileIdx={setCurrentFileIdx}
										setSegmentPositive={setSegmentPositive}
										setParentProgress={setProgress}
										setCoords={setCoords}
										setColor={setColor}
										setSegmentType={setSegmentType}
										setCoordFIdx={setForegroundCurrentFileIdx}
										setCoordAngle={setCoordAngle}
										setFiles={setFiles}
									/>
								</Grid.Col>
							</Grid>
						)}
					</div>
				</Stack>
			</div>
		</>
	);
}
