import { z } from 'zod'

import { http } from '$api/http-client'

const labelsSchema = z.record(z.string(), z.string())
const seedSchema = z.record(z.string(), z.object({ bars: z.number(), price: z.number() }))

const familySchema = z.object({
	id: z.uuid(),
	slug: z.string(),
	scriptKind: z.string(),
	name: z.string(),
	labels: labelsSchema,
	icon: z.string().nullable(),
	sortOrder: z.number(),
	categoryCount: z.number(),
	entryCount: z.number(),
})
export type AdminFamily = z.infer<typeof familySchema>

const categorySchema = z.object({
	id: z.uuid(),
	family: z.string(),
	slug: z.string(),
	name: z.string(),
	labels: labelsSchema,
	icon: z.string().nullable(),
	sortOrder: z.number(),
	entryCount: z.number(),
})
export type AdminCategory = z.infer<typeof categorySchema>

const entrySchema = z.object({
	id: z.uuid(),
	family: z.string(),
	category: z.string(),
	slug: z.string(),
	name: z.string(),
	source: z.string(),
	icon: z.string().nullable(),
	seed: seedSchema.nullable(),
	sortOrder: z.number(),
	enabled: z.boolean(),
	revision: z.number(),
	updatedAt: z.coerce.date(),
})
export type AdminEntry = z.infer<typeof entrySchema>

export type Labels = Record<string, string>
export type Seed = z.infer<typeof seedSchema>

export interface FamilyInput {
	slug: string
	scriptKind: string
	name: string
	labels: Labels
	icon: string | null
	sortOrder: number
}

export interface CategoryInput {
	family: string
	slug: string
	name: string
	labels: Labels
	icon: string | null
	sortOrder: number
}

export interface EntryInput {
	family: string
	category: string
	slug: string
	name: string
	source: string
	icon: string | null
	seed: Seed | null
	sortOrder: number
	enabled: boolean
}

export type EntryPatch = Partial<Omit<EntryInput, 'family' | 'slug'>>
export type TaxonomyPatch = Partial<Omit<FamilyInput, 'scriptKind'>>

const empty = z.undefined()

export const libraryAdminApi = {
	families: () => http.get('/v1/admin/library/families', { schema: z.array(familySchema) }),
	createFamily: (body: FamilyInput) =>
		http.post('/v1/admin/library/families', { schema: familySchema, body }),
	updateFamily: (id: string, body: TaxonomyPatch) =>
		http.patch(`/v1/admin/library/families/${id}`, { schema: familySchema, body }),
	deleteFamily: (id: string) =>
		http.delete(`/v1/admin/library/families/${id}`, { schema: empty }),
	categories: () => http.get('/v1/admin/library/categories', { schema: z.array(categorySchema) }),
	createCategory: (body: CategoryInput) =>
		http.post('/v1/admin/library/categories', { schema: categorySchema, body }),
	updateCategory: (id: string, body: TaxonomyPatch) =>
		http.patch(`/v1/admin/library/categories/${id}`, { schema: categorySchema, body }),
	deleteCategory: (id: string) =>
		http.delete(`/v1/admin/library/categories/${id}`, { schema: empty }),
	entries: () => http.get('/v1/admin/library', { schema: z.array(entrySchema) }),
	createEntry: (body: EntryInput) =>
		http.post('/v1/admin/library', { schema: entrySchema, body }),
	updateEntry: (id: string, body: EntryPatch) =>
		http.patch(`/v1/admin/library/${id}`, { schema: entrySchema, body }),
	deleteEntry: (id: string) => http.delete(`/v1/admin/library/${id}`, { schema: empty }),
}
