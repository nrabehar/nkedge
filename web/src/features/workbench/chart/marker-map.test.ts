import { describe, expect, it } from 'vitest'

import { toSeriesMarkers } from './marker-map'

describe('toSeriesMarkers', () => {
	it('maps shapes, places and sizes onto the chart markers', () => {
		const [first, second] = toSeriesMarkers([
			{
				time: 10,
				shape: 'triangleDown',
				place: 'top',
				color: 'red',
				text: '',
				textColor: 'white',
				size: 'large',
			},
			{
				time: 20,
				shape: 'diamond',
				place: 'bottom',
				color: 'green',
				text: 'Buy',
				textColor: 'white',
				size: 'tiny',
			},
		])
		expect(first).toMatchObject({
			time: 10,
			shape: 'arrowDown',
			position: 'aboveBar',
			size: 1.5,
			text: undefined,
		})
		expect(second).toMatchObject({
			shape: 'square',
			position: 'belowBar',
			size: 0.5,
			text: 'Buy',
		})
	})
})
