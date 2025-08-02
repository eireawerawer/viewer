"use client";
import { Button, FileInput, LoadingOverlay, Paper, Stack } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useState } from "react";

function Inference() {
	const [value, setValue] = useState<File[]>([]);
	const handleClick = async () => {
		if (!value || value.length == 0) return;
		const formData = new FormData();
		for (const val of value) {
			formData.append("files", val);
		}
		try {
			const res = await fetch("http://localhost:5000/processFiles", {
				method: "POST",
				body: formData,
			});
			if (!res.ok) throw new Error(`Status: ${res.status}`);

			const data = await res.json();
			if (!data.uuid) throw new Error("No uuid returned");

			checkStatus(data.uuid);

			const intervalId = setInterval(async () => {
				const result = await checkStatus(data.uuid);
				if (result) {
					clearInterval(intervalId);
				} else {
					console.log("Still processing data");
				}
			}, 1000 * 60);
		} catch (error) {
			console.error("Error fetching data: ", error);
		}
	};
	
	const [visible, { toggle, open }] = useDisclosure(false);
	const checkStatus = async (jobId: string) => {
		if (!jobId) return false;
		try {
			const res = await fetch("http://localhost:5000/status/" + jobId, {
				method: "GET",
			});
			if (!res.ok) throw Error;

			const contentType = res.headers.get("Content-Type");
			if (contentType && contentType.includes("application/json")) {
				// dont have to check content because it only returns json if it is still processing anyways
				return false;
			}
			const blob = await res.blob();
			const url = window.URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = "segmentations.zip";
			document.body.appendChild(link);
			link.click();
			link.remove();
			window.URL.revokeObjectURL(url);
			open();
			return true;
		} catch (error) {
			console.error("Error fetching data: ", error);
			return false;
		}
	};


	return (
		<>
			<Paper shadow="md" p="md" bg="var(--mantine-color-gray-1)">
				<Stack pos="relative">
					<LoadingOverlay visible={visible} overlayProps={{blur: 2}}/>
					<FileInput
						placeholder="Upload file data for inference"
						multiple
						value={value}
						onChange={setValue}
					/>

					<Button
						onClick={() => {
							handleClick();
							toggle();
						}}
					>
						Process data
					</Button>
				</Stack>
			</Paper>
		</>
	);
}

export default Inference;
