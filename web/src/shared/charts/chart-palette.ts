export type ChartPalette = {
	up: string
	down: string
	text: string
	border: string
	background: string
}

export const readChartPalette = (element: HTMLElement): ChartPalette => {
	const styles = getComputedStyle(element)
	const read = (name: string) => styles.getPropertyValue(name).trim()
	return {
		up: read('--up'),
		down: read('--down'),
		text: read('--muted-foreground'),
		border: read('--border'),
		background: read('--background'),
	}
}
