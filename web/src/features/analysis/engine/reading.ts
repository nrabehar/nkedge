import {
	FACTORS,
	type Analysis,
	type EconomyFactor,
	type FrameReading,
	type Proof,
} from '../api/analysis-api'

export type Lean = 'up' | 'down' | 'flat'

const FLAT = 0.15

export const leanOf = (score: number): Lean =>
	score >= FLAT ? 'up' : score <= -FLAT ? 'down' : 'flat'

const FAINT = 0.08

export type FactorReading = { factor: EconomyFactor; lean: Lean }

export const factorReadings = (
	factors: readonly { factor: string; value: number }[],
): FactorReading[] =>
	FACTORS.flatMap((factor) => {
		const value = factors.find((item) => item.factor === factor)?.value
		if (value === undefined) return []
		return [{ factor, lean: value >= FAINT ? 'up' : value <= -FAINT ? 'down' : 'flat' }]
	})

export const balanceOf = (leans: readonly Lean[]): Lean => {
	const up = leans.filter((lean) => lean === 'up').length
	const down = leans.filter((lean) => lean === 'down').length
	return up > down ? 'up' : down > up ? 'down' : 'flat'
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

export const headlineOf = (
	analysis: Pick<Analysis, 'verdict' | 'strong' | 'proven' | 'reason'>,
): Headline => {
	const { verdict, strong, proven, reason } = analysis
	if (verdict === 'wait') return 'news'
	if (verdict === 'neutral') return reason === 'economy_against' ? 'economyAgainst' : 'neutral'
	if (!proven) return verdict === 'up' ? 'leanUp' : 'leanDown'
	if (verdict === 'up') return strong ? 'strongBuy' : 'buy'
	return strong ? 'strongSell' : 'sell'
}

const PARTS = ['trend', 'momentum', 'structure', 'stretch'] as const
export type Part = (typeof PARTS)[number]

export const strongestParts = (frame: FrameReading): { part: Part; lean: 'up' | 'down' }[] =>
	PARTS.map((part) => ({ part, value: frame[part] }))
		.filter(({ value }) => Math.abs(value) >= FLAT)
		.toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
		.slice(0, 2)
		.map(({ part, value }) => ({ part, lean: value > 0 ? 'up' : 'down' }))

export type ProofOutcome = 'passed' | 'losing' | 'unclear' | 'few'

export const outcomeOf = (proof: Proof, minCases = 30): ProofOutcome => {
	if (proof.passed) return 'passed'
	if (proof.cases < minCases) return 'few'
	return proof.averageMove < 0 ? 'losing' : 'unclear'
}

export const needlePoint = (score: number, radius: number): { x: number; y: number } => {
	const angle = (Math.max(-1, Math.min(1, score)) * Math.PI) / 2
	return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}
