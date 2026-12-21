import { z } from 'zod'

const STORAGE_KEY = 'nkedge-viewport'
const MAX_ENTRIES = 200

export const viewSchema = z.object({
	span: z.number().positive(),
	offset: z.number(),
	toTime: z.number().nullable(),
})

export type SavedView = z.infer<typeof viewSchema>

const storeSchema = z.record(z.string(), viewSchema)

export const viewKey = (instrument: string, resolution: string): string =>
	`${instrument}|${resolution}`

export const parseViews = (raw: string | null): Record<string, SavedView> => {
	if (!raw) return {}
	try {
		const parsed = storeSchema.safeParse(JSON.parse(raw))
		return parsed.success ? parsed.data : {}
	} catch {
		return {}
	}
}

export const withView = (
	views: Record<string, SavedView>,
	key: string,
	view: SavedView,
): Record<string, SavedView> => {
	const { [key]: _previous, ...rest } = views
	const entries = Object.entries({ ...rest, [key]: view })
	return Object.fromEntries(entries.slice(-MAX_ENTRIES))
}

export const viewportStore = {
	get: (key: string): SavedView | undefined => parseViews(localStorage.getItem(STORAGE_KEY))[key],
	save: (key: string, view: SavedView): void => {
		try {
			const views = parseViews(localStorage.getItem(STORAGE_KEY))
			localStorage.setItem(STORAGE_KEY, JSON.stringify(withView(views, key, view)))
		} catch {
			return
		}
	},
}
