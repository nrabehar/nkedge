import { ANALYSIS_SCRIPTS } from './scripts/analysis'
import type { BuiltinScript } from './scripts/define'
import { MOMENTUM_SCRIPTS } from './scripts/momentum'
import { STRATEGY_SCRIPTS } from './scripts/strategy'
import { TIMEFRAME_SCRIPTS } from './scripts/timeframe'
import { TREND_SCRIPTS } from './scripts/trend'
import { VOLATILITY_SCRIPTS } from './scripts/volatility'
import { VOLUME_SCRIPTS } from './scripts/volume'

export type { BuiltinScript }

export const BUILTIN_SCRIPTS: readonly BuiltinScript[] = [
	...TREND_SCRIPTS,
	...MOMENTUM_SCRIPTS,
	...VOLATILITY_SCRIPTS,
	...VOLUME_SCRIPTS,
	...ANALYSIS_SCRIPTS,
	...TIMEFRAME_SCRIPTS,
	...STRATEGY_SCRIPTS,
]

export const findBuiltin = (id: string): BuiltinScript | undefined =>
	BUILTIN_SCRIPTS.find((item) => item.id === id)
