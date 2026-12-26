import { workbenchCopy } from '../../copy'
import { timezones } from '../../engine/time-format'
import {
	BROWSER_ZONE,
	MAX_ATR_LENGTH,
	MAX_PRECISION,
	MAX_REVERSAL,
} from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Choice, Section, Toggle } from '../settings-fields'

const DEFAULT_PRECISION = 'default'
const PRECISIONS = [
	DEFAULT_PRECISION,
	...Array.from({ length: MAX_PRECISION + 1 }, (_, digits) => String(digits)),
]

export const SymbolTab = () => {
	const copy = workbenchCopy.chartSettings
	const { symbol } = useChartSettings()
	const { patch } = chartSettingsStore
	const zones = [BROWSER_ZONE, ...timezones()]
	return (
		<>
			<Section title={copy.symbol.candles}>
				<Toggle
					label={copy.symbol.colorByPrevClose}
					checked={symbol.colorByPrevClose}
					onChange={(colorByPrevClose) => patch('symbol', { colorByPrevClose })}
				/>
				<Toggle
					label={copy.symbol.body}
					checked={symbol.body}
					onChange={(body) => patch('symbol', { body })}
				/>
				<Toggle
					label={copy.symbol.borders}
					checked={symbol.borders}
					onChange={(borders) => patch('symbol', { borders })}
				/>
				<Toggle
					label={copy.symbol.wick}
					checked={symbol.wick}
					onChange={(wick) => patch('symbol', { wick })}
				/>
			</Section>
			<Section title={copy.symbol.data}>
				<Choice
					label={copy.symbol.precision}
					value={symbol.precision === null ? DEFAULT_PRECISION : String(symbol.precision)}
					options={PRECISIONS}
					labelOf={(option) =>
						option === DEFAULT_PRECISION ? copy.symbol.precisionDefault : option
					}
					onChange={(option) =>
						patch('symbol', {
							precision: option === DEFAULT_PRECISION ? null : Number(option),
						})
					}
				/>
				<Choice
					label={copy.symbol.timezone}
					value={symbol.timezone}
					options={zones}
					labelOf={(zone) =>
						zone === BROWSER_ZONE ? copy.symbol.browserZone : zone.replaceAll('_', ' ')
					}
					onChange={(timezone) => patch('symbol', { timezone })}
				/>
			</Section>
			<Section title={copy.symbol.synthetic}>
				<Amount
					label={copy.symbol.atrLength}
					value={symbol.atrLength}
					min={1}
					max={MAX_ATR_LENGTH}
					suffix={copy.canvas.bars}
					onChange={(atrLength) => patch('symbol', { atrLength })}
				/>
				<Amount
					label={copy.symbol.lineBreakDepth}
					value={symbol.lineBreakDepth}
					min={1}
					max={MAX_REVERSAL}
					onChange={(lineBreakDepth) => patch('symbol', { lineBreakDepth })}
				/>
				<Amount
					label={copy.symbol.reversalBoxes}
					value={symbol.reversalBoxes}
					min={1}
					max={MAX_REVERSAL}
					onChange={(reversalBoxes) => patch('symbol', { reversalBoxes })}
				/>
				<Amount
					label={copy.symbol.kagiMultiple}
					value={symbol.kagiMultiple}
					min={0.5}
					max={MAX_REVERSAL}
					suffix={copy.canvas.times}
					onChange={(kagiMultiple) => patch('symbol', { kagiMultiple })}
				/>
			</Section>
		</>
	)
}
