import { z } from 'zod'

import { http } from '$api/http-client'

export const SIDES = ['long', 'short'] as const
export type Side = (typeof SIDES)[number]
export const SOURCES = ['manual', 'signal', 'chart', 'import'] as const
export type Source = (typeof SOURCES)[number]
export const FOLLOW_MODES = ['close', 'ask', 'off'] as const

const nullableNumber = z.number().nullable()

const accountSchema = z.object({
	id: z.string(),
	name: z.string(),
	kind: z.enum(['real', 'practice']),
	currency: z.string(),
	startingBalance: z.number(),
	origin: z.string(),
	archived: z.boolean(),
	balance: z.number(),
	openTrades: z.number(),
	closedTrades: z.number(),
	unknownResults: z.number(),
	createdAt: z.string(),
})
export type JournalAccount = z.infer<typeof accountSchema>

const exitSchema = z.object({
	id: z.string(),
	at: z.string(),
	size: z.number(),
	price: z.number(),
	reason: z.string(),
	estimated: z.boolean(),
	rate: nullableNumber,
	result: nullableNumber,
})
export type TradeExit = z.infer<typeof exitSchema>

const tradeSchema = z.object({
	id: z.string(),
	accountId: z.string(),
	currency: z.string(),
	instrumentId: z.string().nullable(),
	symbol: z.string(),
	side: z.enum(SIDES),
	size: z.number(),
	remaining: z.number(),
	contractSize: z.number(),
	quoteCurrency: z.string(),
	fixedRate: nullableNumber,
	entryAt: z.string(),
	entryPrice: z.number(),
	initialStop: nullableNumber,
	stop: nullableNumber,
	target: nullableNumber,
	follow: z.boolean(),
	touched: z
		.object({
			reason: z.enum(['stop', 'target', 'signal']),
			price: z.number(),
			at: z.string(),
		})
		.nullable(),
	fees: z.number(),
	riskMoney: nullableNumber,
	status: z.enum(['open', 'closed']),
	exitAt: z.string().nullable(),
	exitPrice: nullableNumber,
	exitReason: z.string().nullable(),
	result: nullableNumber,
	estimated: z.boolean(),
	notes: z.string(),
	tags: z.array(z.string()),
	source: z.enum(SOURCES),
	signal: z
		.object({
			id: z.string(),
			model: z.string(),
			resolution: z.string(),
			state: z.string(),
		})
		.nullable(),
	exits: z.array(exitSchema),
})
export type JournalTrade = z.infer<typeof tradeSchema>

const releaseSchema = z.object({
	title: z.string(),
	subject: z.string(),
	importance: z.number(),
	scheduledAt: z.string(),
})

const positionSchema = tradeSchema.extend({
	bid: nullableNumber,
	ask: nullableNumber,
	priceAt: z.string().nullable(),
	moneyPerPoint: nullableNumber,
	openResult: nullableNumber,
	stopResult: nullableNumber,
	targetResult: nullableNumber,
	economy: z
		.object({
			effect: z.enum(['for', 'against', 'none']),
			score: z.number(),
			proven: z.boolean(),
			drivers: z.array(z.string()),
		})
		.nullable(),
	releases: z.array(releaseSchema),
})
export type JournalPosition = z.infer<typeof positionSchema>

const tradesPageSchema = z.object({
	total: z.number(),
	page: z.number(),
	limit: z.number(),
	trades: z.array(tradeSchema),
})

const resultRowSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	side: z.enum(SIDES),
	entryAt: z.string(),
	exitAt: z.string(),
	result: z.number(),
	fees: z.number(),
	riskMoney: nullableNumber,
	tags: z.array(z.string()),
	source: z.enum(SOURCES),
	model: z.string().nullable(),
	estimated: z.boolean(),
})
export type ResultRow = z.infer<typeof resultRowSchema>

const resultsSchema = z.object({
	currency: z.string(),
	startingBalance: z.number(),
	balanceBefore: z.number(),
	unknownResults: z.number(),
	truncated: z.boolean(),
	trades: z.array(resultRowSchema),
})
export type JournalResults = z.infer<typeof resultsSchema>

const settingsSchema = z.object({
	riskPercent: z.number(),
	maxRiskPercent: z.number(),
	maxDailyLossPercent: z.number(),
	maxOpenRiskPercent: z.number(),
	maxSameBet: z.number(),
	sameBetAt: z.number(),
	sameBetDays: z.number(),
	minTrades: z.number(),
	newsHours: z.number(),
	newsImportance: z.number(),
	economyAt: z.number(),
	followMode: z.enum(FOLLOW_MODES),
})
export type JournalSettings = z.infer<typeof settingsSchema>

const contextSchema = z.object({
	accountId: z.string(),
	currency: z.string(),
	balance: z.number(),
	balanceComplete: z.boolean(),
	quoteCurrency: z.string().nullable(),
	rate: nullableNumber,
	rateAt: z.string().nullable(),
	bid: nullableNumber,
	ask: nullableNumber,
	priceAt: z.string().nullable(),
	contractSize: nullableNumber,
	dayResult: z.number(),
	others: z.array(
		z.object({
			tradeId: z.string(),
			symbol: z.string(),
			side: z.enum(SIDES),
			risk: nullableNumber,
			correlation: nullableNumber,
		}),
	),
	economyScore: nullableNumber,
	releases: z.array(releaseSchema),
	settings: settingsSchema,
})
export type TradeContext = z.infer<typeof contextSchema>

const importSchema = z.object({
	created: z.number(),
	duplicates: z.number(),
	rows: z.array(
		z.object({ status: z.enum(['new', 'duplicate']), instrument: z.string().nullable() }),
	),
})

const marketSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	name: z.string(),
	category: z.string().optional(),
})
export type JournalMarket = z.infer<typeof marketSchema>

const limitsSchema = z.object({ instruments: z.object({ max: z.number() }) })

const candlesSchema = z.object({
	candles: z.array(
		z.object({
			time: z.number(),
			open: z.number(),
			high: z.number(),
			low: z.number(),
			close: z.number(),
		}),
	),
})
export type TradeCandle = z.infer<typeof candlesSchema>['candles'][number]

export type AccountInput = Pick<JournalAccount, 'name' | 'kind' | 'currency' | 'startingBalance'>

export type ExitInput = {
	at?: string
	price: number
	size?: number
	result?: number | null
}

type TradeFields = {
	size: number
	contractSize?: number
	quoteCurrency?: string
	fixedRate?: number | null
	entryAt?: string
	entryPrice: number
	stop?: number | null
	target?: number | null
	fees?: number
	notes?: string
	tags?: string[]
	follow?: boolean
}

export type TradeInput = TradeFields & {
	accountId: string
	instrumentId?: string
	symbol?: string
	side: Side
	signalId?: string
	source?: 'manual' | 'chart'
	exit?: Omit<ExitInput, 'size'>
}

export type TradePatch = Partial<TradeFields> & { initialStop?: number | null }

export type TradeFilters = {
	account?: string | undefined
	status?: 'open' | 'closed' | undefined
	outcome?: 'win' | 'loss' | 'unknown' | undefined
	side?: Side | undefined
	source?: Source | undefined
	tag?: string | undefined
	symbol?: string | undefined
	q?: string | undefined
	from?: string | undefined
	to?: string | undefined
}

export type ImportedTrade = {
	externalId?: string
	symbol: string
	side: Side
	size: number
	contractSize?: number
	entryAt: string
	entryPrice: number
	stop?: number | null
	target?: number | null
	exitAt?: string
	exitPrice?: number
	profit?: number | null
	fees?: number
	notes?: string
	tags?: string[]
}

export type ChartJournalTrade = {
	externalId: string
	instrumentId: string
	symbol: string
	side: Side
	size: number
	entryAt: string
	entryPrice: number
	stop?: number | null
	target?: number | null
	fees?: number
	exit?: {
		at: string
		price: number
		reason: 'manual' | 'stop' | 'target'
		result: number
	} | null
}

export type ChartJournal = {
	currency: string
	startingBalance: number
	trades: ChartJournalTrade[]
}

const empty = z.undefined()
const trade = { schema: tradeSchema }
const pathOf = (id: string): string => `/v1/journal/trades/${id}`

export const journalApi = {
	accounts: () => http.get('/v1/journal/accounts', { schema: z.array(accountSchema) }),
	createAccount: (body: AccountInput) =>
		http.post('/v1/journal/accounts', { schema: accountSchema, body }),
	updateAccount: (id: string, body: Partial<AccountInput> & { archived?: boolean }) =>
		http.patch(`/v1/journal/accounts/${id}`, { schema: accountSchema, body }),
	deleteAccount: (id: string) => http.delete(`/v1/journal/accounts/${id}`, { schema: empty }),
	positions: (query: { account?: string | undefined; instrument?: string | undefined }) =>
		http.get('/v1/journal/positions', { schema: z.array(positionSchema), query }),
	context: (query: {
		account: string
		instrument?: string | undefined
		quote?: string | undefined
		dayStart: string
	}) => http.get('/v1/journal/context', { schema: contextSchema, query }),
	trades: (filters: TradeFilters, page: number, limit: number) =>
		http.get('/v1/journal/trades', {
			schema: tradesPageSchema,
			query: { ...filters, page, limit },
		}),
	trade: (id: string) => http.get(pathOf(id), trade),
	createTrade: (body: TradeInput) => http.post('/v1/journal/trades', { ...trade, body }),
	updateTrade: (id: string, body: TradePatch) => http.patch(pathOf(id), { ...trade, body }),
	deleteTrade: (id: string) => http.delete(pathOf(id), { schema: empty }),
	closeTrade: (id: string, body: ExitInput) =>
		http.post(`${pathOf(id)}/exits`, { ...trade, body }),
	updateExit: (id: string, exitId: string, body: Partial<ExitInput>) =>
		http.patch(`${pathOf(id)}/exits/${exitId}`, { ...trade, body }),
	removeExit: (id: string, exitId: string) => http.delete(`${pathOf(id)}/exits/${exitId}`, trade),
	keepOpen: (id: string) => http.post(`${pathOf(id)}/keep-open`, trade),
	results: (account: string, from: string | undefined) =>
		http.get('/v1/journal/results', { schema: resultsSchema, query: { account, from } }),
	tags: () => http.get('/v1/journal/tags', { schema: z.array(z.string()) }),
	settings: () => http.get('/v1/journal/settings', { schema: settingsSchema }),
	saveSettings: (body: Partial<JournalSettings>) =>
		http.patch('/v1/journal/settings', { schema: settingsSchema, body }),
	importTrades: (accountId: string, trades: ImportedTrade[], dryRun: boolean) =>
		http.post('/v1/journal/import', {
			schema: importSchema,
			body: { accountId, trades, dryRun },
		}),
	syncChart: (body: ChartJournal) =>
		http.put('/v1/journal/chart', { schema: accountSchema, body }),
	markets: async () => {
		const { instruments } = await http.get('/v1/limits', { schema: limitsSchema })
		return http.get('/v1/instruments', {
			schema: z.array(marketSchema),
			query: { limit: instruments.max },
		})
	},
	candles: (query: { instrument: string; resolution: string; from: string; to: string }) =>
		http.get('/v1/candles', {
			schema: candlesSchema,
			query: { ...query, price: 'bid', limit: 1000 },
		}),
}
