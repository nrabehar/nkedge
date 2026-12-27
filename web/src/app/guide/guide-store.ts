import { z } from 'zod'

import { createDocument, useDocument } from '@/shared/workspace'

import { GUIDE_LISTS, type GuideList } from './steps'

const progressSchema = z.object({ hidden: z.array(z.enum(GUIDE_LISTS)) })
type Progress = z.infer<typeof progressSchema>

const NOTHING: Progress = { hidden: [] }

const store = createDocument<Progress>({
	key: 'guide.progress',
	fallback: NOTHING,
	parse: (stored) => {
		const parsed = progressSchema.safeParse(stored)
		return parsed.success ? parsed.data : NOTHING
	},
})

export const hideGuide = (list: GuideList) =>
	store.update(({ hidden }) => ({
		hidden: hidden.includes(list) ? hidden : [...hidden, list],
	}))

export const showGuides = () => store.set(NOTHING)

export const useHiddenGuides = () => useDocument(store).hidden
