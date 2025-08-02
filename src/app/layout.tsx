// Import styles of packages that you've installed.
// All packages except `@mantine/hooks` require styles imports
import "@mantine/core/styles.css";

import {
	ColorSchemeScript,
	MantineProvider,
	createTheme,
	mantineHtmlProps,
} from "@mantine/core";

const theme = createTheme({
	fontFamily: "Verdana, sans-serif",
	fontFamilyMonospace: "Monaco, Courier, monospace",
	headings: { fontFamily: "Monaco, sans-serif" },
});

export const metadata = {
	title: "AI Inference",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="en" {...mantineHtmlProps}>
			<head>
				<ColorSchemeScript />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap" rel="stylesheet" />
			</head>
			<body>
				<MantineProvider theme={theme}>{children}</MantineProvider>
			</body>
		</html>
	);
}
