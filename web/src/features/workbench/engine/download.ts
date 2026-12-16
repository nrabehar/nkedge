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
