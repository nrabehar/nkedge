import { describe, expect, it } from 'vitest'

import { compileCached } from './compile-cache'
import { resolveLibrary, syncLibraries } from './library-registry'

const MATHS = 'library "Maths"\nexport fn double(x: number) -> number { x * 2 }'
const USER = 'indicator "T"\nimport "Maths" as m\nshow m.double(close)'

describe('library registry', () => {
	it('lets a script import a library saved among the scripts', () => {
		expect(compileCached(USER).runnable).toBe(false)
		syncLibraries([{ source: MATHS }, { source: USER }])
		expect(resolveLibrary('Maths')).toBe(MATHS)
		expect(compileCached(USER).runnable).toBe(true)
	})

	it('sees an edited library through the compile cache', () => {
		syncLibraries([{ source: MATHS }])
		expect(compileCached(USER).runnable).toBe(true)
		syncLibraries([{ source: MATHS.replace('double', 'twice') }])
		expect(compileCached(USER).runnable).toBe(false)
	})
})
