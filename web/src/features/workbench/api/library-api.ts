import { z } from 'zod'

import { http } from '$api/http-client'

const seedSchema = z.record(z.string(), z.object({ bars: z.number(), price: z.number() }))

const entrySchema = z.object({
	id: z.uuid(),
	kind: z.string(),
	slug: z.string(),
	category: z.string(),
	name: z.string(),
	source: z.string(),
	icon: z.string().nullable(),
	seed: seedSchema.nullable(),
	sortOrder: z.number(),
	enabled: z.boolean(),
	revision: z.number(),
})

export type LibraryEntry = z.infer<typeof entrySchema>

export const fetchLibrary = () => http.get('/v1/library', { schema: z.array(entrySchema) })
