import { useState } from 'react'

import { useAdminCopy } from '../locales'
import { LibraryScriptsTab } from './library-scripts-tab'
import { LibraryStructureTab } from './library-structure-tab'

const PARTS = ['structure', 'scripts'] as const
type Part = (typeof PARTS)[number]

export const LibraryTab = () => {
	const copy = useAdminCopy()
	const [part, setPart] = useState<Part>('structure')

	return (
		<div className="flex flex-col gap-4">
			<div role="tablist" className="flex gap-1">
				{PARTS.map((id) => (
					<button
						key={id}
						role="tab"
						type="button"
						aria-selected={part === id}
						onClick={() => setPart(id)}
						className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-muted-foreground aria-selected:bg-muted aria-selected:text-foreground"
					>
						{copy.library.tabs[id]}
					</button>
				))}
			</div>
			{part === 'structure' && <LibraryStructureTab />}
			{part === 'scripts' && <LibraryScriptsTab />}
		</div>
	)
}
