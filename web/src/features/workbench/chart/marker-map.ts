import type { SeriesMarker, SeriesMarkerShape, Time } from 'lightweight-charts'

import type { MarkerModel } from '../engine/render-model'

import { asTime } from './time'

const SHAPES: Readonly<Record<MarkerModel['shape'], SeriesMarkerShape>> = {
	cross: 'circle',
	x: 'circle',
	circle: 'circle',
	triangleUp: 'arrowUp',
	triangleDown: 'arrowDown',
	flag: 'square',
	diamond: 'square',
	square: 'square',
	arrowUp: 'arrowUp',
	arrowDown: 'arrowDown',
	labelUp: 'arrowUp',
	labelDown: 'arrowDown',
}

const SIZES: Readonly<Record<MarkerModel['size'], number>> = {
	tiny: 0.5,
	small: 0.75,
	normal: 1,
	large: 1.5,
	huge: 2,
}

const position = (place: MarkerModel['place']): 'aboveBar' | 'belowBar' =>
	place === 'below' || place === 'bottom' ? 'belowBar' : 'aboveBar'

export const toSeriesMarkers = (markers: readonly MarkerModel[]): SeriesMarker<Time>[] =>
	markers.map((marker) => ({
		time: asTime(marker.time),
		position: position(marker.place),
		shape: SHAPES[marker.shape],
		color: marker.color,
		text: marker.text === '' ? undefined : marker.text,
		size: SIZES[marker.size],
	}))
