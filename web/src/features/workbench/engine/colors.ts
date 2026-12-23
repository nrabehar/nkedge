export const rgbaToCss = (value: number): string => {
	const red = (value >>> 24) & 255
	const green = (value >>> 16) & 255
	const blue = (value >>> 8) & 255
	const alpha = (value & 255) / 255
	return alpha === 1
		? `rgb(${red}, ${green}, ${blue})`
		: `rgba(${red}, ${green}, ${blue}, ${Number(alpha.toFixed(3))})`
}

export const fadeRgba = (value: number, factor: number): string => {
	const alpha = Math.round((value & 255) * Math.min(Math.max(factor, 0), 1))
	return rgbaToCss(((value & 0xffffff00) | alpha) >>> 0)
}

export const rgbaOpacity = (value: number): number => Number(((value & 255) / 255).toFixed(3))

export const cssToRgba = (value: string): number => {
	const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value.trim())
	if (!match) return 0x000000ff
	const rgb = Number.parseInt(match[1] ?? '000000', 16)
	const alpha = match[2] ? Number.parseInt(match[2], 16) : 255
	return ((rgb << 8) | alpha) >>> 0
}

export const rgbaToHex = (value: number): string =>
	`#${(value >>> 8).toString(16).padStart(6, '0')}`
