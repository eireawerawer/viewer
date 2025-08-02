import { ColorSwatch, Group, Stack, Text } from "@mantine/core";
import { upperFirst } from "@mantine/hooks";
import { IconLetterB, IconLetterF } from "@tabler/icons-react";
import { roundDigits } from "../(helpers)/helper";
import { NiftiFile } from "../viewer/page";
import { Coords } from "./CanvasCompositeViewer";

interface Props {
	coords: Coords | null;
	files: NiftiFile[];
	color: string;
	angle: string;
	currentFileIdx: number;
	foregroundCurrentFileIdx: number;
}

interface Mapping {
	[key: string]: number;
}

const angleMapping: Mapping = {
	axial: 2,
	sagittal: 0,
	coronal: 1,
};

function CoordinatesDisplay({
	coords,
	files,
	color,
	angle,
	currentFileIdx,
	foregroundCurrentFileIdx,
}: Props) {
	if (
		!coords ||
		!files[currentFileIdx].slices ||
		!files[currentFileIdx].spacing ||
		!files[currentFileIdx].volume
	)
		return;
	const bFile = files[currentFileIdx];
	const fFile =
		foregroundCurrentFileIdx == -1
			? { file: { name: "None" } }
			: files[foregroundCurrentFileIdx];
	const angleNum = angleMapping[angle];
	const nonAxes = [0, 1, 2].filter((i) => i !== angleNum);

	const sliceIndex = Math.max(0, Math.round(coords.pixel[angleNum]));

	const rowIndex = Math.min(
		Math.max(0, Math.round(coords.pixel[nonAxes[0]])),
		files[currentFileIdx].volume[angleNum][sliceIndex]?.length - 1
	);

	const colIndex = Math.min(
		Math.max(0, Math.round(coords.pixel[nonAxes[1]])),
		files[currentFileIdx].volume[angleNum][sliceIndex]?.[rowIndex]?.length - 1
	);
	const voxelHU =
		files[currentFileIdx].volume[angleNum]?.[sliceIndex]?.[rowIndex]?.[
			colIndex
		];
	const displayHU = voxelHU !== undefined ? voxelHU.toFixed(3) : "Out of frame";
	let fDisplayHU;
	if (files[foregroundCurrentFileIdx] && files[foregroundCurrentFileIdx].volume) {
		const fRowIndex = Math.min(
			Math.max(0, Math.round(coords.pixel[nonAxes[0]])),
			files[foregroundCurrentFileIdx].volume[angleNum][sliceIndex]?.length - 1
		);

		const fColIndex = Math.min(
			Math.max(0, Math.round(coords.pixel[nonAxes[1]])),
			files[foregroundCurrentFileIdx].volume[angleNum][sliceIndex]?.[fRowIndex]
				?.length - 1
		);
		const fVoxelHU =
			files[foregroundCurrentFileIdx].volume[angleNum]?.[sliceIndex]?.[
				fRowIndex
			]?.[fColIndex];
		fDisplayHU = fVoxelHU !== undefined ? fVoxelHU.toFixed(3) : "Out of frame";
	}
	// console.log(
	// 	"Volume shape:",
	// 	files[currentFileIdx].volume[angleNum]?.[sliceIndex]?.length,
	// 	files[currentFileIdx].volume[angleNum]?.[sliceIndex]?.[rowIndex]?.length
	// );
	// console.log(files[currentFileIdx].volume[angleNum])
	// if (!files[currentFileIdx].volume[angleNum]?.[sliceIndex]) {
	// 	return "Slice not loaded";
	// }
	return (
		<Stack>
			{/* color + LPS depths + angle + spacing */}
			<Group gap="lg">
				<Group gap="sm">
					<ColorSwatch
						color={color}
						size="var(--mantine-spacing-md)"
						radius="0"
					/>
					<Text>{upperFirst(color)}</Text>
				</Group>
				<Text>
					{`(L ${coords.world[0]}, P ${coords.world[1] * -1}, S ${
						coords.world[2]
					})`}
				</Text>
				<Text>
					{`${upperFirst(angle)} Sp: ${roundDigits(
						files[currentFileIdx].spacing[angleNum],
						3
					)}`}
				</Text>
			</Group>
			{/* F B + image pixel + HU/OOF */}
			<Group>
				<IconLetterF size={14} />
				<Text>
					<span style={{ fontWeight: "bold" }}>{fFile.file.name}</span>
					&nbsp;
					{`(${coords.pixel[0]}, ${coords.pixel[1]}, ${coords.pixel[2]})`}
				</Text>
				<Text fw="bold">{fDisplayHU == undefined ? "" : fDisplayHU}</Text>
			</Group>
			<Group>
				<IconLetterB size={14} />
				<Text>
					<span style={{ fontWeight: "bold" }}>{bFile.file.name}</span>
					&nbsp;
					{`(${coords.pixel[0]}, ${coords.pixel[1]}, ${coords.pixel[2]})`}
				</Text>
				<Text fw="bold">{displayHU}</Text>
			</Group>
		</Stack>
	);
}

export default CoordinatesDisplay;
