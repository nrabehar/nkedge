import { expect, it } from 'vitest'

import { librariesOf, syncLibraries } from './library-registry'

it('sends a script with the libraries it needs, and theirs', () => {
	const inner = { source: 'library "inner"\n' }
	const outer = { source: 'library "outer"\nuse inner\n' }
	const other = { source: 'library "other"\n' }
	syncLibraries([inner, outer, other])
	expect(Object.keys(librariesOf('indicator "x"\nuse outer\n')).toSorted()).toEqual([
		'inner',
		'outer',
	])
	syncLibraries([])
})
