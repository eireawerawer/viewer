"use client";
import {
	ActionIcon,
	Group,
	NativeSelect,
	Paper,
	Slider,
	Stack,
	Text,
} from "@mantine/core";
import { IconLetterB, IconLetterF } from "@tabler/icons-react";
import React, { useState } from "react";
import { roundDigits } from "../(helpers)/helper";
import { NiftiFile } from "../viewer/page";

interface Props {
	files: NiftiFile[];
	localCurrentFileIdx: number;
	setCurrentFileIdx: React.Dispatch<React.SetStateAction<number>>;
	setLocalCurrentFileIdx: React.Dispatch<React.SetStateAction<number>>;
	setForegroundCurrentFileIdx: React.Dispatch<React.SetStateAction<number>>;
	setBackgroundOpacity: React.Dispatch<React.SetStateAction<number>>;
	foregroundCurrentFileIdx: number;
	linked: boolean;
	backgroundOpacity: number;
}

interface SelectorProps {
	isForeground: boolean;
}

function FBComponent({
	files,
	setLocalCurrentFileIdx,
	localCurrentFileIdx,
	linked,
	setCurrentFileIdx,
	setForegroundCurrentFileIdx,
	foregroundCurrentFileIdx,
	setBackgroundOpacity,
	backgroundOpacity,
}: Props) {
	function getName(
		isForeground: boolean,
		foregroundCurrentFileIdx: number,
		localCurrentFileIdx: number
	) {
		if (isForeground) {
			if (foregroundCurrentFileIdx == -1) return "None";
			return files[foregroundCurrentFileIdx].file.name;
		}
		if (localCurrentFileIdx == -1) return "None";
		return files[localCurrentFileIdx].file.name;
	}

	function SelectorFile({ isForeground }: SelectorProps) {
		const mapping: Record<string, number> = Object.fromEntries(
			files.map((value, index) => [value.file.name, index])
		);

		const [name, setName] = useState<string>(
			getName(isForeground, foregroundCurrentFileIdx, localCurrentFileIdx)
		);
		return (
			<NativeSelect
				value={name}
				data={["None", ...files.map((val) => val.file.name)]}
				onChange={(event) => {
					const val =
						event.currentTarget.value == "None"
							? -1
							: mapping[event.currentTarget.value];

					if (isForeground) {
						setForegroundCurrentFileIdx(val);
					} else {
						setLocalCurrentFileIdx(val);
						if (linked) {
							setCurrentFileIdx(val);
						}
					}
					setName(
						getName(isForeground, foregroundCurrentFileIdx, localCurrentFileIdx)
					);
				}}
				w="10rem"
			/>
		);
	}
	return (
		<Paper>
			<Stack>
				<Group>
					<ActionIcon variant="subtle">
						<IconLetterF size={14} />
					</ActionIcon>
					<SelectorFile isForeground={true} />
				</Group>
				<Group>
					<ActionIcon variant="subtle">
						<IconLetterB size={14} />
					</ActionIcon>
					<SelectorFile isForeground={false} />
				</Group>
                <Text fz="sm">
                    Change composition
                </Text>
				<Slider
					onChange={(e) =>
						setBackgroundOpacity(roundDigits(e/100, 2))
					}
					value={parseFloat((backgroundOpacity * 100).toFixed(0))}
				/>
			</Stack>
		</Paper>
	);
}

export default FBComponent;
