export function capitalize(word: string) {
	if (!word) return "";
	return word.charAt(0).toUpperCase() + word.slice(1);
}

export function roundDigits(x: number, digits: number) {
	return parseFloat(x.toFixed(digits));
}