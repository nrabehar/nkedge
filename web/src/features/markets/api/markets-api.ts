import { z } from 'zod'

import { http } from '$api/http-client'

import {
	boardSchema,
	comparisonSchema,
	detailSchema,
	savedViewSchema,
	scanResultSchema,
	settingsSchema,
	viewSchema,
	type Period,
	type ScannerSettings,
	type ScanQuery,
	type ViewQuery,
} from './schemas'

export type ViewBody = { name: string; query: ViewQuery }

export const marketsApi = {
	board: (period: Period) =>
		http.get('/v1/scanner/markets', { schema: boardSchema, query: { period } }),
	market: (id: string) => http.get(`/v1/scanner/markets/${id}`, { schema: detailSchema }),
	comparison: () => http.get('/v1/scanner/comparison', { schema: comparisonSchema }),
	search: (body: ScanQuery) =>
		http.post('/v1/scanner/search', { schema: scanResultSchema, body }),
	views: () => http.get('/v1/scanner/views', { schema: z.array(viewSchema) }),
	createView: (body: ViewBody) =>
		http.post('/v1/scanner/views', { schema: savedViewSchema, body }),
	updateView: (id: string, body: ViewBody) =>
		http.put(`/v1/scanner/views/${id}`, { schema: savedViewSchema, body }),
	removeView: (id: string) => http.delete(`/v1/scanner/views/${id}`, { schema: z.undefined() }),
	settings: () => http.get('/v1/scanner/settings', { schema: settingsSchema }),
	saveSettings: (body: Partial<ScannerSettings>) =>
		http.patch('/v1/scanner/settings', { schema: settingsSchema, body }),
}
