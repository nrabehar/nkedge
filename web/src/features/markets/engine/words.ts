import { marketsCopy as copy } from '../copy'
import type { MarketFacts, Metrics } from '../api/schemas'

const regions = new Intl.DisplayNames('en', { type: 'region', fallback: 'code' })

export const placeOf = (subject: string): string => {
	const known = copy.places[subject]
	if (known) return known
	if (!/^[A-Z]{3}$/.test(subject)) return subject
	const code = subject.slice(0, 2)
	const name = regions.of(code)
	return name && name !== code ? name : subject
}

export const typeName = (type: string): string =>
	copy.types[type] ?? type.charAt(0) + type.slice(1).toLowerCase()

const UNITS: Readonly<Record<string, string>> = { M: 'm', H: 'h', D: 'd', W: 'w' }

export const frameCode = (code: string): string => {
	const [, unit = '', digits = ''] = /^([MHDW])(\d+)$/.exec(code) ?? []
	return unit ? `${digits}${UNITS[unit]}` : code
}

export type MovementLevel = 'calm' | 'quiet' | 'usual' | 'busy' | 'lively'

export const movementOf = (
	volatility: NonNullable<Metrics['volatility']>,
	calm = 0.15,
	lively = 0.85,
): MovementLevel => {
	if (volatility.rank <= calm) return 'calm'
	if (volatility.rank >= lively) return 'lively'
	if (volatility.ratio < 0.85) return 'quiet'
	return volatility.ratio > 1.2 ? 'busy' : 'usual'
}

export type Headline =
	| 'strongBuy'
	| 'buy'
	| 'strongSell'
	| 'sell'
	| 'leanUp'
	| 'leanDown'
	| 'neutral'
	| 'economyAgainst'
	| 'news'

export const headlineOf = ({
	verdict,
	strong,
	proven,
	reason,
}: Pick<
	NonNullable<MarketFacts['advice']>,
	'verdict' | 'strong' | 'proven' | 'reason'
>): Headline => {
	if (verdict === 'wait') return 'news'
	if (verdict === 'neutral') return reason === 'economy_against' ? 'economyAgainst' : 'neutral'
	if (!proven) return verdict === 'up' ? 'leanUp' : 'leanDown'
	if (verdict === 'up') return strong ? 'strongBuy' : 'buy'
	return strong ? 'strongSell' : 'sell'
}

export type Closeness = 'strongSame' | 'same' | 'none' | 'opposite' | 'strongOpposite'

export const closenessOf = (value: number): Closeness => {
	const size = Math.abs(value)
	if (size < 0.35) return 'none'
	if (value > 0) return size >= 0.75 ? 'strongSame' : 'same'
	return size >= 0.75 ? 'strongOpposite' : 'opposite'
}

const MINUTE = 60_000

export const waitText = (at: number, now: number): string => {
	const minutes = Math.max(0, Math.ceil((at - now) / MINUTE))
	if (minutes === 0) return copy.now
	if (minutes < 60) return `${minutes} min`
	const hours = Math.floor(minutes / 60)
	if (hours < 24) return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`
	const days = Math.floor(hours / 24)
	return hours % 24 === 0 ? `${days} d` : `${days} d ${hours % 24} h`
}

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const weekdayClock = new Intl.DateTimeFormat('en-GB', {
	weekday: 'short',
	hour: '2-digit',
	minute: '2-digit',
})

export const clockText = (at: number): string => clock.format(at)

export const openingText = (at: number, now: number): string =>
	new Date(at).toDateString() === new Date(now).toDateString()
		? clockText(at)
		: weekdayClock.format(at).replace(',', '')
