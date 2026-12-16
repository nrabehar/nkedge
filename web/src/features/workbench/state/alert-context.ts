import type { PriceSide } from '../api/chart-api'
import type { ResolutionCode } from '../engine/resolutions'

export type ChartContext = {
	instrumentId: string
	symbol: string
	resolution: ResolutionCode
	price: PriceSide
}
