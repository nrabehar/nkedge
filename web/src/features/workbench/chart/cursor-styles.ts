import type { CursorMode } from './layer-types'

type Shape = { width: number; height: number; x: number; y: number; body: string; fallback: string }

const HALO = 'stroke="#131722" stroke-opacity="0.85"'
const INK = 'stroke="#ffffff"'

const plus = (): Shape => {
	const arms = [
		[1, 16, 12, 16],
		[20, 16, 31, 16],
		[16, 1, 16, 12],
		[16, 20, 16, 31],
	]
	const lines = (paint: string, width: number) =>
		arms
			.map(
				([x1, y1, x2, y2]) =>
					`<line x1="${String(x1)}" y1="${String(y1)}" x2="${String(x2)}" y2="${String(y2)}" ${paint} stroke-width="${String(width)}" stroke-linecap="round"/>`,
			)
			.join('')
	return {
		width: 32,
		height: 32,
		x: 16,
		y: 16,
		body: lines(HALO, 3.5) + lines(INK, 1.5),
		fallback: 'crosshair',
	}
}

const bars = (vertical: boolean): Shape => {
	const long = 26
	const short = 12
	const rect = (offset: number, paint: string, width: number) =>
		vertical
			? `<rect x="3.5" y="${String(offset)}" width="5" height="9" rx="1" fill="none" ${paint} stroke-width="${String(width)}"/>`
			: `<rect x="${String(offset)}" y="3.5" width="9" height="5" rx="1" fill="none" ${paint} stroke-width="${String(width)}"/>`
	const first = 1.5
	const second = 15.5
	return {
		width: vertical ? short : long,
		height: vertical ? long : short,
		x: vertical ? short / 2 : long / 2,
		y: vertical ? long / 2 : short / 2,
		body:
			rect(first, HALO, 3.5) +
			rect(second, HALO, 3.5) +
			rect(first, INK, 1.5) +
			rect(second, INK, 1.5),
		fallback: 'crosshair',
	}
}

const dot = (): Shape => ({
	width: 20,
	height: 20,
	x: 10,
	y: 10,
	body:
		`<circle cx="10" cy="10" r="5" fill="none" ${HALO} stroke-width="3.5"/>` +
		`<circle cx="10" cy="10" r="5" fill="none" ${INK} stroke-width="1.5"/>` +
		`<circle cx="10" cy="10" r="1.6" fill="#ffffff" ${HALO} stroke-width="1"/>`,
	fallback: 'crosshair',
})

const wand = (): Shape => ({
	width: 30,
	height: 30,
	x: 3,
	y: 3,
	body:
		`<line x1="8" y1="8" x2="26" y2="26" ${HALO} stroke-width="6" stroke-linecap="round"/>` +
		'<line x1="8" y1="8" x2="26" y2="26" stroke="#8d5a2b" stroke-width="4" stroke-linecap="round"/>' +
		'<line x1="8" y1="8" x2="13" y2="13" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>' +
		'<path d="M4 0 L5.2 2.8 L8 4 L5.2 5.2 L4 8 L2.8 5.2 L0 4 L2.8 2.8 Z" fill="#ffd54a" stroke="#131722" stroke-width="0.8"/>',
	fallback: 'crosshair',
})

const eraser = (): Shape => ({
	width: 32,
	height: 30,
	x: 3,
	y: 3,
	body:
		'<g transform="rotate(40 14 14)">' +
		`<rect x="4" y="9" width="22" height="11" rx="2.5" fill="#f4f4f4" ${HALO} stroke-width="2.5"/>` +
		'<rect x="4" y="9" width="9" height="11" rx="2.5" fill="#f08aa0"/>' +
		'<rect x="4" y="9" width="22" height="11" rx="2.5" fill="none" stroke="#131722" stroke-width="1"/>' +
		'</g>',
	fallback: 'cell',
})

const url = ({ width, height, x, y, body, fallback }: Shape): string => {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">${body}</svg>`
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${String(x)} ${String(y)}, ${fallback}`
}

export const CURSOR_STYLES: Readonly<Record<CursorMode, string>> = {
	cross: url(plus()),
	horizontal: url(bars(false)),
	vertical: url(bars(true)),
	dot: url(dot()),
	arrow: 'default',
	demonstration: 'default',
	magic: url(wand()),
	eraser: url(eraser()),
}

export const CURSOR_ATTRIBUTE = 'data-nk-cursor'
const HOVER_ATTRIBUTE = 'data-nk-hover'
const SHEET_ID = 'nk-cursor-styles'

export const installCursorStyles = (): void => {
	if (document.getElementById(SHEET_ID)) return
	const sheet = document.createElement('style')
	sheet.id = SHEET_ID
	sheet.textContent = Object.entries(CURSOR_STYLES)
		.map(
			([mode, value]) =>
				`[${CURSOR_ATTRIBUTE}="${mode}"] > td:nth-child(2) canvas { cursor: ${value}; }`,
		)
		.concat(`[${CURSOR_ATTRIBUTE}] > td:nth-child(3) canvas { cursor: ns-resize; }`)
		.concat(
			['pointer', 'move', 'grabbing', 'ns-resize', 'ew-resize'].map(
				(state) =>
					`[${CURSOR_ATTRIBUTE}][${HOVER_ATTRIBUTE}="${state}"] > td:nth-child(2) canvas { cursor: ${state}; }`,
			),
		)
		.join('\n')
	document.head.append(sheet)
}
