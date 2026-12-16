export const slugify = (name: string): string => {
	const slug = name
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
	return slug || 'script'
}

export const lineOf = (text: string, offset: number): number => {
	let line = 1
	const end = Math.min(Math.max(offset, 0), text.length)
	for (let index = 0; index < end; index += 1) {
		if (text.charCodeAt(index) === 10) line += 1
	}
	return line
}

export const downloadBlob = (filename: string, blob: Blob): void => {
	const url = URL.createObjectURL(blob)
	const link = document.createElement('a')
	link.href = url
	link.download = filename
	document.body.append(link)
	link.click()
	link.remove()
	URL.revokeObjectURL(url)
}

export const downloadText = (filename: string, text: string): void =>
	downloadBlob(filename, new Blob([text], { type: 'text/plain;charset=utf-8' }))

export const SCRIPT_FILE_LIMIT = 200_000

export type ScriptFile = { source: string } | { problem: 'empty' | 'large' }

export const readScriptFile = async (file: File): Promise<ScriptFile> => {
	if (file.size > SCRIPT_FILE_LIMIT) return { problem: 'large' }
	const source = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
	return source.trim() === '' ? { problem: 'empty' } : { source }
}
