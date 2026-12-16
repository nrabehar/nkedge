import { describe, expect, it } from 'vitest'

import { CHART_TYPES } from '../state/workbench-state'

import { CHART_GROUPS } from './chart-groups'

describe('chart type groups', () => {
	it('list every chart type exactly once', () => {
		const listed = CHART_GROUPS.flat().toSorted()
		expect(listed).toEqual([...CHART_TYPES].toSorted())
	})
})
