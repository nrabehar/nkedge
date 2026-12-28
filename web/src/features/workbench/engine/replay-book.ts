import { newAccount } from '../state/paper-schema'
import type { PaperAccount, PaperSettings } from '../state/paper-schema'

import type { Bar } from './bar'
import { applyBars } from './paper'

type Page = { at: number; account: PaperAccount }

export type ReplayBook = {
	market: string
	seen: number
	start: PaperAccount
	pages: readonly Page[]
}

export const startBook = (market: string, seen: number, settings: PaperSettings): ReplayBook => ({
	market,
	seen,
	start: newAccount(settings),
	pages: [],
})

export const accountAt = (book: ReplayBook, cursor: number): PaperAccount =>
	book.pages.findLast((page) => page.at <= cursor)?.account ?? book.start

export const writeBook = (book: ReplayBook, cursor: number, account: PaperAccount): ReplayBook => ({
	...book,
	seen: cursor,
	pages: [...book.pages.filter((page) => page.at < cursor), { at: cursor, account }],
})

export const advanceBook = (book: ReplayBook, bars: readonly Bar[], cursor: number): ReplayBook => {
	if (cursor <= book.seen) return book
	let account = accountAt(book, book.seen)
	const pages = [...book.pages]
	for (const bar of bars) {
		if (bar.time <= book.seen || bar.time > cursor) continue
		if (account.positions.length === 0 && account.orders.length === 0) break
		const next = applyBars(account, book.market, [bar], new Map([[book.market, bar.close]]))
		if (next === account) continue
		account = next
		pages.push({ at: bar.time, account })
	}
	return { ...book, seen: cursor, pages }
}
