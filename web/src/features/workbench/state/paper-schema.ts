import { z } from 'zod'

export const SIDES = ['buy', 'sell'] as const
export const ORDER_KINDS = ['limit', 'stop'] as const

export const positionSchema = z.object({
	id: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	side: z.enum(SIDES),
	qty: z.number(),
	entry: z.number(),
	openedAt: z.number(),
	stop: z.number().optional(),
	target: z.number().optional(),
})

export const orderSchema = z.object({
	id: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	side: z.enum(SIDES),
	qty: z.number(),
	kind: z.enum(ORDER_KINDS),
	price: z.number(),
	createdAt: z.number(),
	stop: z.number().optional(),
	target: z.number().optional(),
})

export const tradeSchema = z.object({
	id: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	side: z.enum(SIDES),
	qty: z.number(),
	entry: z.number(),
	exit: z.number(),
	openedAt: z.number(),
	closedAt: z.number(),
	pnl: z.number(),
	commission: z.number(),
	reason: z.enum(['manual', 'stop', 'target']),
})

export const paperSettingsSchema = z.object({
	initial: z.number().positive(),
	currency: z.string(),
	commission: z.number().min(0),
	leverage: z.number().min(1),
})

export const paperSchema = z.object({
	settings: paperSettingsSchema,
	balance: z.number(),
	positions: z.array(positionSchema),
	orders: z.array(orderSchema),
	history: z.array(tradeSchema),
})

export type Side = (typeof SIDES)[number]
export type PaperPosition = z.infer<typeof positionSchema>
export type PaperOrder = z.infer<typeof orderSchema>
export type PaperTrade = z.infer<typeof tradeSchema>
export type PaperSettings = z.infer<typeof paperSettingsSchema>
export type PaperAccount = z.infer<typeof paperSchema>

export const DEFAULT_PAPER_SETTINGS: PaperSettings = {
	initial: 100_000,
	currency: 'USD',
	commission: 0.0002,
	leverage: 30,
}

export const newAccount = (settings: PaperSettings = DEFAULT_PAPER_SETTINGS): PaperAccount => ({
	settings,
	balance: settings.initial,
	positions: [],
	orders: [],
	history: [],
})
