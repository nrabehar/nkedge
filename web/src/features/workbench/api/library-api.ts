import { z } from 'zod'

import { http } from '$api/http-client'

const seedSchema = z.record(z.string(), z.object({ bars: z.number(), price: z.number() }))

const familySchema = z.object({
	slug: z.string(),
	scriptKind: z.string(),
	name: z.string(),
	icon: z.string().nullable(),
})

const categorySchema = z.object({
	family: z.string(),
	slug: z.string(),
	name: z.string(),
	icon: z.string().nullable(),
	toolbar: z.string().nullable(),
})

const entrySchema = z.object({
	id: z.uuid(),
	family: z.string(),
	category: z.string(),
	slug: z.string(),
	name: z.string(),
	source: z.string(),
	icon: z.string().nullable(),
	seed: seedSchema.nullable(),
})

const catalogSchema = z.object({
	families: z.array(familySchema),
	categories: z.array(categorySchema),
	entries: z.array(entrySchema),
})

export type LibraryEntry = z.infer<typeof entrySchema>
export type LibraryCatalogPayload = z.infer<typeof catalogSchema>

export const fetchLibrary = () => http.get('/v1/library', { schema: catalogSchema })
