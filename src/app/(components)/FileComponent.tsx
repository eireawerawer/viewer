// "use client";
import { Button, FileButton, Paper, Stack } from "@mantine/core";
import React from "react";
import { NiftiFile } from "../viewer/page";

interface Props {
	setCurrentFileIdx: React.Dispatch<React.SetStateAction<number>>;
	files: NiftiFile[];
	setFiles: React.Dispatch<React.SetStateAction<NiftiFile[]>>;
}

function FileComponent({ setCurrentFileIdx, files, setFiles }: Props) {
	return (
		<>
			<Paper miw="12rem" bg="var(--mantine-color-gray-2)" p="md">
				<Stack>
					{files.length == 0 ? (
						<Paper bg="var(--mantine-color-gray-1)" shadow="md" p="md">
							Your files go here
						</Paper>
					) : (
						files.map((val, idx) => {
							return (
								<Paper
									bg="var(--mantine-color-gray-1)"
									shadow="md"
									p="md"
									key={idx}
									style={{
										cursor: "pointer",
									}}
									onClick={() => setCurrentFileIdx(idx)}
								>
									{val.file.name}
								</Paper>
							);
						})
					)}
					<FileButton
						onChange={(files) => {
							const niftiFiles: NiftiFile[] = files.map((val) => {
								return {
									file: val,
									processed: false,
									slices: undefined,
									spacing: undefined,
									center:undefined
								};
							});
							setFiles((files) => [...files, ...niftiFiles]);
						}}
						accept=".nii,.nii.gz"
						multiple
					>
						{(props) => (
							<Button variant="light" {...props}>
								Upload NIFTI.nii data
							</Button>
						)}
					</FileButton>
				</Stack>
			</Paper>
		</>
	);
}

export default FileComponent;
