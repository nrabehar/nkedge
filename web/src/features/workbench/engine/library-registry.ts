import { libraryName } from '@nkedge/script'

type Source = { source: string }

let sources: Readonly<Record<string, string>> = {}
let version = 0
let seen: readonly Source[] = []

const sameSources = (a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>) => {
	const keys = Object.keys(a)
	return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key])
}

export const syncLibraries = (scripts: readonly Source[]): void => {
	if (scripts === seen) return
	seen = scripts
	const next: Record<string, string> = {}
	for (const script of scripts) {
		const name = libraryName(script.source)
		if (name !== undefined) next[name] = script.source
	}
	if (sameSources(sources, next)) return
	sources = next
	version += 1
}

export const resolveLibrary = (name: string): string | undefined => sources[name]

export const librarySources = (): Readonly<Record<string, string>> => sources

export const librariesOf = (source: string): Record<string, string> => {
	const used: Record<string, string> = {}
	const pending = [source]
	for (let text = pending.pop(); text !== undefined; text = pending.pop()) {
		for (const [name, library] of Object.entries(sources)) {
			if (name in used || !text.includes(name)) continue
			used[name] = library
			pending.push(library)
		}
	}
	return used
}

export const libraryVersion = (): number => version
