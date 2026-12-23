import { rgbaOpacity, rgbaToHex } from '../engine/colors'
import type { CursorMode } from './layer-types'

type Shape = { width: number; height: number; x: number; y: number; body: string; fallback: string }

export type CursorInk = { ink: number; halo: number }

type Paint = { halo: string; ink: string; haloColor: string; inkColor: string }

const paintOf = ({ ink, halo }: CursorInk): Paint => ({
	halo: `stroke="${rgbaToHex(halo)}" stroke-opacity="${String(rgbaOpacity(halo))}"`,
	ink: `stroke="${rgbaToHex(ink)}" stroke-opacity="${String(rgbaOpacity(ink))}"`,
	haloColor: rgbaToHex(halo),
	inkColor: rgbaToHex(ink),
})

const plus = ({ halo, ink }: Paint): Shape => {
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
		body: lines(halo, 3.5) + lines(ink, 1.5),
		fallback: 'crosshair',
	}
}

const bars = (vertical: boolean, { halo, ink }: Paint): Shape => {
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
			rect(first, halo, 3.5) +
			rect(second, halo, 3.5) +
			rect(first, ink, 1.5) +
			rect(second, ink, 1.5),
		fallback: 'crosshair',
	}
}

const dot = ({ halo, ink, inkColor }: Paint): Shape => ({
	width: 20,
	height: 20,
	x: 10,
	y: 10,
	body:
		`<circle cx="10" cy="10" r="5" fill="none" ${halo} stroke-width="3.5"/>` +
		`<circle cx="10" cy="10" r="5" fill="none" ${ink} stroke-width="1.5"/>` +
		`<circle cx="10" cy="10" r="1.6" fill="${inkColor}" ${halo} stroke-width="1"/>`,
	fallback: 'crosshair',
})

const wand = ({ halo, inkColor, haloColor }: Paint): Shape => ({
	width: 30,
	height: 30,
	x: 3,
	y: 3,
	body:
		`<line x1="8" y1="8" x2="26" y2="26" ${halo} stroke-width="6" stroke-linecap="round"/>` +
		'<line x1="8" y1="8" x2="26" y2="26" stroke="#8d5a2b" stroke-width="4" stroke-linecap="round"/>' +
		`<line x1="8" y1="8" x2="13" y2="13" stroke="${inkColor}" stroke-width="4" stroke-linecap="round"/>` +
		`<path d="M4 0 L5.2 2.8 L8 4 L5.2 5.2 L4 8 L2.8 5.2 L0 4 L2.8 2.8 Z" fill="#ffd54a" stroke="${haloColor}" stroke-width="0.8"/>`,
	fallback: 'crosshair',
})

const eraser = ({ halo, haloColor }: Paint): Shape => ({
	width: 32,
	height: 30,
	x: 3,
	y: 3,
	body:
		'<g transform="rotate(40 14 14)">' +
		`<rect x="4" y="9" width="22" height="11" rx="2.5" fill="#f4f4f4" ${halo} stroke-width="2.5"/>` +
		'<rect x="4" y="9" width="9" height="11" rx="2.5" fill="#f08aa0"/>' +
		`<rect x="4" y="9" width="22" height="11" rx="2.5" fill="none" stroke="${haloColor}" stroke-width="1"/>` +
		'</g>',
	fallback: 'cell',
})

const url = ({ width, height, x, y, body, fallback }: Shape): string => {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">${body}</svg>`
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${String(x)} ${String(y)}, ${fallback}`
}

export const cursorStyles = (colors: CursorInk): Readonly<Record<CursorMode, string>> => {
	const paint = paintOf(colors)
	return {
		cross: url(plus(paint)),
		horizontal: url(bars(false, paint)),
		vertical: url(bars(true, paint)),
		dot: url(dot(paint)),
		arrow: 'default',
		demonstration: 'default',
		magic: url(wand(paint)),
		eraser: url(eraser(paint)),
	}
}

export const CURSOR_ATTRIBUTE = 'data-nk-cursor'
const HOVER_ATTRIBUTE = 'data-nk-hover'
const SHEET_ID = 'nk-cursor-styles'

export const installCursorStyles = (colors: CursorInk): void => {
	const found = document.getElementById(SHEET_ID)
	const sheet = found ?? document.createElement('style')
	sheet.id = SHEET_ID
	const text = Object.entries(cursorStyles(colors))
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
	if (sheet.textContent !== text) sheet.textContent = text
	if (!found) document.head.append(sheet)
}
