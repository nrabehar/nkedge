export type ChartPalette = {
	up: string
	down: string
	text: string
	grid: string
	background: string
	crosshair: string
	crosshairLabel: string
}

export const readChartPalette = (element: HTMLElement): ChartPalette => {
	const styles = getComputedStyle(element)
	const read = (name: string) => styles.getPropertyValue(name).trim()
	return {
		up: read('--up'),
		down: read('--down'),
		text: read('--muted-foreground'),
		grid: read('--chart-grid'),
		background: read('--background'),
		crosshair: read('--chart-crosshair'),
		crosshairLabel: read('--chart-crosshair-label'),
	}
}
