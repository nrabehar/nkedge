import { workbenchCopy } from '../../copy'
import { REPLAY_SPEEDS } from '../../engine/replay'
import { MAX_COMPARE, MAX_REPLAY_STEP, MIN_REPLAY_STEP } from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Choice, Paint, Section, Toggle } from '../settings-fields'

export const TradingTab = () => {
	const copy = workbenchCopy.chartSettings
	const settings = useChartSettings()
	const { trading } = settings
	const { patch } = chartSettingsStore
	return (
		<>
			<Section title={copy.trading.general}>
				<Toggle
					label={copy.statusLine.buySell}
					hint={copy.statusLine.buySellHint}
					checked={settings.statusLine.buySell}
					onChange={(buySell) => patch('statusLine', { buySell })}
				/>
			</Section>
			<Section title={copy.trading.results}>
				<Paint
					label={copy.trading.win}
					value={trading.winColor}
					onChange={(winColor) => patch('trading', { winColor })}
				/>
				<Paint
					label={copy.trading.loss}
					value={trading.lossColor}
					onChange={(lossColor) => patch('trading', { lossColor })}
				/>
				<Amount
					label={copy.trading.holdOut}
					value={trading.holdOut}
					min={0}
					max={90}
					suffix={copy.canvas.percent}
					onChange={(holdOut) => patch('trading', { holdOut })}
				/>
			</Section>
			<Section title={copy.trading.orders}>
				<Amount
					label={copy.trading.orderShare}
					value={trading.orderShare}
					min={1}
					max={100}
					suffix={copy.canvas.percent}
					onChange={(orderShare) => patch('trading', { orderShare })}
				/>
				<Amount
					label={copy.trading.riskPercent}
					value={trading.riskPercent}
					min={0.01}
					max={100}
					suffix={copy.canvas.percent}
					onChange={(riskPercent) => patch('trading', { riskPercent })}
				/>
			</Section>
			<Section title={copy.trading.journal}>
				<Toggle
					label={copy.trading.journalLines}
					hint={copy.trading.journalLinesHint}
					checked={trading.journalLines}
					onChange={(journalLines) => patch('trading', { journalLines })}
				/>
				<Toggle
					label={copy.trading.journalPractice}
					hint={copy.trading.journalPracticeHint}
					checked={trading.journalPractice}
					onChange={(journalPractice) => patch('trading', { journalPractice })}
				/>
			</Section>
			<Section title={copy.trading.compare}>
				<Amount
					label={copy.trading.maxCompare}
					value={trading.maxCompare}
					min={1}
					max={MAX_COMPARE}
					onChange={(maxCompare) => patch('trading', { maxCompare })}
				/>
			</Section>
			<Section title={copy.trading.replay}>
				<Choice
					label={copy.trading.replaySpeed}
					value={String(trading.replaySpeed)}
					options={REPLAY_SPEEDS.map(String)}
					labelOf={copy.trading.replaySpeedOf}
					onChange={(raw) => {
						const replaySpeed = REPLAY_SPEEDS.find((speed) => String(speed) === raw)
						if (replaySpeed) patch('trading', { replaySpeed })
					}}
				/>
				<Amount
					label={copy.trading.replayStep}
					value={trading.replayStep}
					min={MIN_REPLAY_STEP}
					max={MAX_REPLAY_STEP}
					suffix={copy.trading.milliseconds}
					onChange={(replayStep) => patch('trading', { replayStep })}
				/>
			</Section>
		</>
	)
}
