import { describe, expect, it } from 'vitest'

import { lineOf, readScriptFile, SCRIPT_FILE_LIMIT, slugify } from './download'

describe('download helpers', () => {
	it('builds safe file names', () => {
		expect(slugify('Moyenne Mobile (Été)')).toBe('moyenne-mobile-ete')
		expect(slugify('***')).toBe('script')
	})

	it('counts lines from an offset', () => {
		const text = 'a\nbb\nccc'
		expect(lineOf(text, 0)).toBe(1)
		expect(lineOf(text, 3)).toBe(2)
		expect(lineOf(text, 6)).toBe(3)
		expect(lineOf(text, 999)).toBe(3)
	})
})

describe('readScriptFile', () => {
	it('normalizes line endings and strips a byte order mark', async () => {
		const file = new File(['\uFEFFindicator("A")\r\nshow close'], 'a.nks')
		expect(await readScriptFile(file)).toEqual({ source: 'indicator("A")\nshow close' })
	})
	it('rejects blank files', async () => {
		expect(await readScriptFile(new File(['  \n'], 'a.nks'))).toEqual({ problem: 'empty' })
	})
	it('rejects files that are too large', async () => {
		const file = new File(['x'.repeat(SCRIPT_FILE_LIMIT + 1)], 'a.nks')
		expect(await readScriptFile(file)).toEqual({ problem: 'large' })
	})
})
