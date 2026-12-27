export const SEARCHABLE_OPTIONS = 12
export const SEARCHABLE_ROWS = 10
export const PAGE_ROWS = 25

export const showsFilters = (rows: number, filtering: boolean): boolean =>
	filtering || rows > SEARCHABLE_ROWS

export const matchesText = (label: string, query: string): boolean => {
	const text = label.toLocaleLowerCase()
	return query
		.trim()
		.toLocaleLowerCase()
		.split(/\s+/)
		.every((part) => text.includes(part))
}
