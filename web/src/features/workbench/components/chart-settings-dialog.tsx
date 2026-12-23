import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { timezones } from '../engine/time-format'
import { workbenchCopy } from '../copy'
import {
	BROWSER_ZONE,
	DATE_FORMATS,
	LABEL_MODES,
	LINE_MODES,
	MAX_LENS_REACH,
	MAX_MARGIN,
	MAX_PRECISION,
	MAX_RIGHT_BARS,
	MAX_TEXT_SIZE,
	MIN_TEXT_SIZE,
	TITLE_MODES,
	VISIBILITIES,
	WATERMARKS,
	COLOR_VISIONS,
} from '../state/chart-settings'
import type { DateFormat, SettingsGroup } from '../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../state/chart-settings-store'

import { Amount, Choice, Section, Slider, Toggle } from './settings-fields'

const TABS = ['symbol', 'statusLine', 'scales', 'canvas', 'trading', 'alerts'] as const
type Tab = (typeof TABS)[number]

const GROUP_OF: Readonly<Record<Tab, SettingsGroup>> = {
	symbol: 'symbol',
	statusLine: 'statusLine',
	scales: 'scales',
	canvas: 'canvas',
	trading: 'statusLine',
	alerts: 'alerts',
}

const DATE_SAMPLES: Readonly<Record<DateFormat, string>> = {
	dMonYy: "29 Sep '97",
	isoDate: '1997-09-29',
	dmy: '29/09/1997',
	mdy: '09/29/1997',
}

const DEFAULT_PRECISION = 'default'
const PRECISIONS = [
	DEFAULT_PRECISION,
	...Array.from({ length: MAX_PRECISION + 1 }, (_, digits) => String(digits)),
]

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const ChartSettingsDialog = ({ open, onOpenChange }: Props) => {
	const copy = workbenchCopy.chartSettings
	const settings = useChartSettings()
	const [tab, setTab] = useState<Tab>('symbol')
	const { patch } = chartSettingsStore
	const zones = [BROWSER_ZONE, ...timezones()]
	const visibility = (option: (typeof VISIBILITIES)[number]) => copy.scales.visibility[option]

	const panel = () => {
		switch (tab) {
			case 'symbol': {
				const { symbol } = settings
				return (
					<>
						<Section title={copy.symbol.candles}>
							<Toggle
								label={copy.symbol.colorByPrevClose}
								checked={symbol.colorByPrevClose}
								onChange={(colorByPrevClose) =>
									patch('symbol', { colorByPrevClose })
								}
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
								value={
									symbol.precision === null
										? DEFAULT_PRECISION
										: String(symbol.precision)
								}
								options={PRECISIONS}
								labelOf={(option) =>
									option === DEFAULT_PRECISION
										? copy.symbol.precisionDefault
										: option
								}
								onChange={(option) =>
									patch('symbol', {
										precision:
											option === DEFAULT_PRECISION ? null : Number(option),
									})
								}
							/>
							<Choice
								label={copy.symbol.timezone}
								value={symbol.timezone}
								options={zones}
								labelOf={(zone) =>
									zone === BROWSER_ZONE
										? copy.symbol.browserZone
										: zone.replaceAll('_', ' ')
								}
								onChange={(timezone) => patch('symbol', { timezone })}
							/>
						</Section>
					</>
				)
			}
			case 'statusLine': {
				const line = settings.statusLine
				return (
					<>
						<Section title={copy.statusLine.instrument}>
							<Toggle
								label={copy.statusLine.logo}
								checked={line.logo}
								onChange={(logo) => patch('statusLine', { logo })}
							/>
							<Choice
								label={copy.statusLine.title}
								value={line.title}
								options={TITLE_MODES}
								labelOf={(option) => copy.statusLine.titles[option]}
								onChange={(title) => patch('statusLine', { title })}
							/>
							<Toggle
								label={copy.statusLine.marketStatus}
								checked={line.marketStatus}
								onChange={(marketStatus) => patch('statusLine', { marketStatus })}
							/>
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
								onChange={(indicatorTitles) =>
									patch('statusLine', { indicatorTitles })
								}
							/>
							<Toggle
								label={copy.statusLine.indicatorInputs}
								checked={line.indicatorInputs}
								onChange={(indicatorInputs) =>
									patch('statusLine', { indicatorInputs })
								}
							/>
							<Toggle
								label={copy.statusLine.indicatorValues}
								checked={line.indicatorValues}
								onChange={(indicatorValues) =>
									patch('statusLine', { indicatorValues })
								}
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
									onChange={(backgroundOpacity) =>
										patch('statusLine', { backgroundOpacity })
									}
								/>
							</div>
						</Section>
					</>
				)
			}
			case 'scales': {
				const { scales } = settings
				return (
					<>
						<Section title={copy.scales.priceScale}>
							<Choice
								label={copy.scales.currencyUnit}
								value={scales.currencyUnit}
								options={VISIBILITIES}
								labelOf={visibility}
								onChange={(currencyUnit) => patch('scales', { currencyUnit })}
							/>
							<Choice
								label={copy.scales.scaleButtons}
								value={scales.scaleButtons}
								options={VISIBILITIES}
								labelOf={visibility}
								onChange={(scaleButtons) => patch('scales', { scaleButtons })}
							/>
						</Section>
						<Section title={copy.scales.labels}>
							<Toggle
								label={copy.scales.countdown}
								checked={scales.countdown}
								onChange={(countdown) => patch('scales', { countdown })}
							/>
							<Choice
								label={copy.scales.symbolLabel}
								value={scales.symbolLabel}
								options={LABEL_MODES}
								labelOf={(option) => copy.scales.labelModes[option]}
								onChange={(symbolLabel) => patch('scales', { symbolLabel })}
							/>
							<Choice
								label={copy.scales.prevDayClose}
								value={scales.prevDayClose}
								options={LINE_MODES}
								labelOf={(option) => copy.scales.lineModes[option]}
								onChange={(prevDayClose) => patch('scales', { prevDayClose })}
							/>
							<Choice
								label={copy.scales.highLow}
								value={scales.highLow}
								options={LINE_MODES}
								labelOf={(option) => copy.scales.lineModes[option]}
								onChange={(highLow) => patch('scales', { highLow })}
							/>
							<Choice
								label={copy.scales.bidAsk}
								value={scales.bidAsk}
								options={LINE_MODES}
								labelOf={(option) => copy.scales.lineModes[option]}
								onChange={(bidAsk) => patch('scales', { bidAsk })}
							/>
						</Section>
						<Section title={copy.scales.timeScale}>
							<Toggle
								label={copy.scales.dayOfWeek}
								checked={scales.dayOfWeek}
								onChange={(dayOfWeek) => patch('scales', { dayOfWeek })}
							/>
							<Choice
								label={copy.scales.dateFormat}
								value={scales.dateFormat}
								options={DATE_FORMATS}
								labelOf={(option) => DATE_SAMPLES[option]}
								onChange={(dateFormat) => patch('scales', { dateFormat })}
							/>
							<Choice
								label={copy.scales.hours}
								value={scales.hours12 ? '12' : '24'}
								options={['24', '12']}
								labelOf={(option) =>
									option === '12' ? copy.scales.hours12 : copy.scales.hours24
								}
								onChange={(option) => patch('scales', { hours12: option === '12' })}
							/>
						</Section>
					</>
				)
			}
			case 'canvas': {
				const { canvas } = settings
				return (
					<>
						<Section title={copy.canvas.basic}>
							<Toggle
								label={copy.canvas.vertGrid}
								checked={canvas.vertGrid}
								onChange={(vertGrid) => patch('canvas', { vertGrid })}
							/>
							<Toggle
								label={copy.canvas.horzGrid}
								checked={canvas.horzGrid}
								onChange={(horzGrid) => patch('canvas', { horzGrid })}
							/>
							<Toggle
								label={copy.canvas.cursorLines}
								checked={canvas.cursorLines}
								onChange={(cursorLines) => patch('canvas', { cursorLines })}
							/>
							<Toggle
								label={copy.canvas.livePulse}
								checked={canvas.livePulse}
								onChange={(livePulse) => patch('canvas', { livePulse })}
							/>
							<Toggle
								label={copy.canvas.cursorReadout}
								checked={canvas.cursorReadout}
								onChange={(cursorReadout) => patch('canvas', { cursorReadout })}
							/>
							<Amount
								label={copy.canvas.lensReach}
								value={canvas.lensReach}
								min={0}
								max={MAX_LENS_REACH}
								suffix={copy.canvas.pixels}
								onChange={(lensReach) => patch('canvas', { lensReach })}
							/>
							<Toggle
								label={copy.canvas.navigator}
								checked={canvas.navigator}
								onChange={(navigator) => patch('canvas', { navigator })}
							/>
							<Choice
								label={copy.canvas.colorVision}
								value={canvas.colorVision}
								options={COLOR_VISIONS}
								labelOf={(option) => copy.canvas.colorVisions[option]}
								onChange={(colorVision) => patch('canvas', { colorVision })}
							/>
							<Choice
								label={copy.canvas.watermark}
								value={canvas.watermark}
								options={WATERMARKS}
								labelOf={(option) => copy.canvas.watermarks[option]}
								onChange={(watermark) => patch('canvas', { watermark })}
							/>
						</Section>
						<Section title={copy.canvas.scales}>
							<Amount
								label={copy.canvas.textSize}
								value={canvas.textSize}
								min={MIN_TEXT_SIZE}
								max={MAX_TEXT_SIZE}
								onChange={(textSize) => patch('canvas', { textSize })}
							/>
						</Section>
						<Section title={copy.canvas.buttons}>
							<Choice
								label={copy.canvas.navigation}
								value={canvas.navigation}
								options={VISIBILITIES}
								labelOf={visibility}
								onChange={(navigation) => patch('canvas', { navigation })}
							/>
						</Section>
						<Section title={copy.canvas.margins}>
							<Amount
								label={copy.canvas.top}
								value={canvas.marginTop}
								min={0}
								max={MAX_MARGIN}
								suffix={copy.canvas.percent}
								onChange={(marginTop) => patch('canvas', { marginTop })}
							/>
							<Amount
								label={copy.canvas.bottom}
								value={canvas.marginBottom}
								min={0}
								max={MAX_MARGIN}
								suffix={copy.canvas.percent}
								onChange={(marginBottom) => patch('canvas', { marginBottom })}
							/>
							<Amount
								label={copy.canvas.right}
								value={canvas.marginRight}
								min={0}
								max={MAX_RIGHT_BARS}
								suffix={copy.canvas.bars}
								onChange={(marginRight) => patch('canvas', { marginRight })}
							/>
						</Section>
					</>
				)
			}
			case 'trading':
				return (
					<Section title={copy.trading.general}>
						<Toggle
							label={copy.statusLine.buySell}
							hint={copy.statusLine.buySellHint}
							checked={settings.statusLine.buySell}
							onChange={(buySell) => patch('statusLine', { buySell })}
						/>
					</Section>
				)
			default:
				return (
					<Section title={copy.alerts.visibility}>
						<Toggle
							label={copy.alerts.lines}
							checked={settings.alerts.lines}
							onChange={(lines) => patch('alerts', { lines })}
						/>
						<Toggle
							label={copy.alerts.onlyActive}
							checked={settings.alerts.onlyActive}
							onChange={(onlyActive) => patch('alerts', { onlyActive })}
						/>
					</Section>
				)
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				closeLabel={copy.close}
				className="h-[min(36rem,calc(100dvh-2rem))] w-[min(44rem,calc(100vw-2rem))]"
			>
				<DialogTitle>{copy.title}</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<div className="flex min-h-0 flex-1 gap-4">
					<nav aria-label={copy.title} className="flex w-40 shrink-0 flex-col gap-0.5">
						{TABS.map((name) => (
							<button
								key={name}
								type="button"
								aria-current={tab === name ? 'page' : undefined}
								onClick={() => setTab(name)}
								className={cn(
									'cursor-pointer rounded-md px-2.5 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
									tab === name && 'bg-accent font-medium text-accent-foreground',
								)}
							>
								{copy.tabs[name]}
							</button>
						))}
					</nav>
					<div className="flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
						{panel()}
					</div>
				</div>
				<div className="flex justify-end gap-2 border-t pt-3">
					{tab !== 'trading' && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => chartSettingsStore.reset(GROUP_OF[tab])}
						>
							{copy.reset}
						</Button>
					)}
					<Button variant="outline" size="sm" onClick={chartSettingsStore.resetAll}>
						{copy.resetAll}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}
