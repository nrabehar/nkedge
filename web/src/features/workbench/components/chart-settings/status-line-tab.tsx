import { workbenchCopy } from '../../copy'
import { TITLE_MODES } from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Choice, Section, Slider, Toggle } from '../settings-fields'

export const StatusLineTab = () => {
	const copy = workbenchCopy.chartSettings
	const line = useChartSettings().statusLine
	const { patch } = chartSettingsStore
	return (
		<>
			<Section title={copy.statusLine.instrument}>
				<Choice
					label={copy.statusLine.title}
					value={line.title}
					options={TITLE_MODES}
					labelOf={(option) => copy.statusLine.titles[option]}
					onChange={(title) => patch('statusLine', { title })}
				/>
				{line.title !== 'hidden' && (
					<>
						<Toggle
							label={copy.statusLine.logo}
							checked={line.logo}
							onChange={(logo) => patch('statusLine', { logo })}
						/>
						<Toggle
							label={copy.statusLine.marketStatus}
							checked={line.marketStatus}
							onChange={(marketStatus) => patch('statusLine', { marketStatus })}
						/>
					</>
				)}
				<Toggle
					label={copy.statusLine.chartValues}
					checked={line.chartValues}
					onChange={(chartValues) => patch('statusLine', { chartValues })}
				/>
				<Toggle
					label={copy.statusLine.barChange}
					checked={line.barChange}
					onChange={(barChange) => patch('statusLine', { barChange })}
				/>
				<Toggle
					label={copy.statusLine.volume}
					checked={line.volume}
					onChange={(volume) => patch('statusLine', { volume })}
				/>
				<Toggle
					label={copy.statusLine.lastDayChange}
					checked={line.lastDayChange}
					onChange={(lastDayChange) => patch('statusLine', { lastDayChange })}
				/>
				<Toggle
					label={copy.statusLine.buySell}
					hint={copy.statusLine.buySellHint}
					checked={line.buySell}
					onChange={(buySell) => patch('statusLine', { buySell })}
				/>
			</Section>
			<Section title={copy.statusLine.indicators}>
				<Toggle
					label={copy.statusLine.indicatorTitles}
					checked={line.indicatorTitles}
					onChange={(indicatorTitles) => patch('statusLine', { indicatorTitles })}
				/>
				<Toggle
					label={copy.statusLine.indicatorInputs}
					checked={line.indicatorInputs}
					onChange={(indicatorInputs) => patch('statusLine', { indicatorInputs })}
				/>
				<Toggle
					label={copy.statusLine.indicatorValues}
					checked={line.indicatorValues}
					onChange={(indicatorValues) => patch('statusLine', { indicatorValues })}
				/>
				<div className="flex items-center gap-3">
					<Toggle
						label={copy.statusLine.background}
						checked={line.background}
						onChange={(background) => patch('statusLine', { background })}
					/>
					<Slider
						label={copy.statusLine.background}
						value={line.backgroundOpacity}
						disabled={!line.background}
						onChange={(backgroundOpacity) => patch('statusLine', { backgroundOpacity })}
					/>
				</div>
			</Section>
		</>
	)
}
