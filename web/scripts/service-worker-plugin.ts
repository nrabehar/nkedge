import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { Plugin } from 'vite'

const SHELL_FONT = /(mona-sans|martian-mono)-latin-wdth-normal.*\.woff2$/

const replaceOnce = (text: string, from: string, to: string): string => {
	if (text.split(from).length !== 2) throw new Error(`sw.js must contain ${from} once`)
	return text.replace(from, to)
}

export const serviceWorker = (): Plugin => {
	let shell: string[] = []
	return {
		name: 'nkedge-service-worker',
		apply: 'build',
		generateBundle(_, bundle) {
			const wanted = new Set<string>()
			const add = (name: string) => {
				const chunk = bundle[name]
				if (!chunk || wanted.has(name)) return
				wanted.add(name)
				if (chunk.type !== 'chunk') return
				chunk.imports.forEach(add)
				chunk.viteMetadata?.importedCss.forEach(add)
			}
			for (const item of Object.values(bundle)) {
				if (item.type === 'chunk' && item.isEntry) add(item.fileName)
				if (item.type === 'asset' && SHELL_FONT.test(item.fileName)) add(item.fileName)
			}
			shell = [...wanted].map((name) => `/${name}`).toSorted()
		},
		async writeBundle({ dir }) {
			if (!dir) return
			const path = join(dir, 'sw.js')
			const page = await readFile(join(dir, 'index.html'))
			const source = await readFile(path, 'utf8')
			const build = createHash('sha256')
				.update(page)
				.update(source)
				.update(shell.join())
				.digest('hex')
				.slice(0, 12)
			const named = replaceOnce(source, "const BUILD = 'dev'", `const BUILD = '${build}'`)
			await writeFile(
				path,
				replaceOnce(named, 'const SHELL = []', `const SHELL = ${JSON.stringify(shell)}`),
			)
		},
	}
}
