import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { resolveLocale } from '../engine/format'
import { RANGE_IDS } from '../engine/ranges'
import { timezones } from '../engine/time-format'
import { workbenchCopy } from '../copy'
import {
	BROWSER_LOCALE,
	BROWSER_ZONE,
	MOTIONS,
	TOOL_DOCKS,
	UI_SCALES,
	DATE_FORMATS,
	LABEL_MODES,
	LINE_MODES,
	MAX_ATR_LENGTH,
	MAX_KEYBOARD_JUMP,
	MAX_REVERSAL,
	MAX_LENS_REACH,
	MAX_VOLUME_HEIGHT,
	MAX_WATERMARK_SIZE,
	MAX_ZOOM_STEP,
	MIN_VOLUME_HEIGHT,
	MIN_WATERMARK_SIZE,
	MIN_ZOOM_STEP,
	MAX_MARGIN,
	MAX_PRECISION,
	MAX_RIGHT_BARS,
	MAX_TEXT_SIZE,
	MIN_TEXT_SIZE,
	TITLE_MODES,
	VISIBILITIES,
	WATERMARKS,
	COLOR_VISIONS,
	MAX_COMMAND_RESULTS,
	MAX_COMPARE,
	MAX_EDITOR_FONT,
	MAX_HANDLE_SIZE,
	MAX_PITCH,
	MAX_POLL_SECONDS,
	MAX_REACH,
	MAX_REPLAY_STEP,
	MAX_SAVED,
	MAX_SOUND_LENGTH,
	MAX_UNDO_STEPS,
	MIN_EDITOR_FONT,
	MIN_PITCH,
	MIN_REPLAY_STEP,
	MIN_SOUND_LENGTH,
} from '../state/chart-settings'
import type { DateFormat, SettingsGroup } from '../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../state/chart-settings-store'

import { CHART_FONT_IDS } from '@/shared/charts/chart-options'

import { playBeep } from '../engine/alert-notify'
import { REPLAY_SPEEDS } from '../engine/replay'
import { useChartLimits } from '../hooks/use-chart-limits'

import { Amount, Choice, Paint, Palette, Section, Slider, Toggle } from './settings-fields'

const TABS = [
	'symbol',
	'statusLine',
	'scales',
	'canvas',
	'trading',
	'alerts',
	'data',
	'interface',
] as const
type Tab = (typeof TABS)[number]

const GROUP_OF: Readonly<Record<Tab, SettingsGroup>> = {
	symbol: 'symbol',
	statusLine: 'statusLine',
	scales: 'scales',
	canvas: 'canvas',
	trading: 'trading',
	alerts: 'alerts',
	data: 'data',
	interface: 'interface',
}

const DATE_SAMPLES: Readonly<Record<DateFormat, string>> = {
	dMonYy: "29 Sep '97",
	isoDate: '1997-09-29',
	dmy: '29/09/1997',
	mdy: '09/29/1997',
}

const LOCALE_SAMPLE = 1234567.89

const localeSample = (choice: string): string =>
	new Intl.NumberFormat(resolveLocale(choice, navigator.languages), {
		minimumFractionDigits: 2,
	}).format(LOCALE_SAMPLE)

const DEFAULT_PRECISION = 'default'
const PRECISIONS = [
	DEFAULT_PRECISION,
	...Array.from({ length: MAX_PRECISION + 1 }, (_, digits) => String(digits)),
]

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const ChartSettingsDialog = ({ open, onOpenChange }: Props) => {
	const copy = workbenchCopy.chartSettings
	const settings = useChartSettings()
	const limits = useChartLimits()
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
								label={copy.canvas.cursorReadout}
								checked={canvas.cursorReadout}
								onChange={(cursorReadout) => patch('canvas', { cursorReadout })}
							/>
							<Amount
								label={copy.canvas.lensReach}
								value={canvas.lensReach}
								min={0}
								max={MAX_LENS_REACH}
								suffix={copy.interface.pixels}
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
						<Section title={copy.canvas.layers}>
							<Amount
								label={copy.canvas.volumeOpacity}
								value={canvas.volumeOpacity}
								min={0}
								max={100}
								suffix={copy.canvas.percent}
								onChange={(volumeOpacity) => patch('canvas', { volumeOpacity })}
							/>
							<Amount
								label={copy.canvas.volumeHeight}
								value={canvas.volumeHeight}
								min={MIN_VOLUME_HEIGHT}
								max={MAX_VOLUME_HEIGHT}
								suffix={copy.canvas.percent}
								onChange={(volumeHeight) => patch('canvas', { volumeHeight })}
							/>
							<Amount
								label={copy.canvas.areaOpacity}
								value={canvas.areaOpacity}
								min={0}
								max={100}
								suffix={copy.canvas.percent}
								onChange={(areaOpacity) => patch('canvas', { areaOpacity })}
							/>
							<Amount
								label={copy.canvas.watermarkOpacity}
								value={canvas.watermarkOpacity}
								min={0}
								max={100}
								suffix={copy.canvas.percent}
								onChange={(watermarkOpacity) =>
									patch('canvas', { watermarkOpacity })
								}
							/>
							<Amount
								label={copy.canvas.watermarkSize}
								value={canvas.watermarkSize}
								min={MIN_WATERMARK_SIZE}
								max={MAX_WATERMARK_SIZE}
								suffix={copy.interface.pixels}
								onChange={(watermarkSize) => patch('canvas', { watermarkSize })}
							/>
						</Section>
						<Section title={copy.canvas.moving}>
							<Amount
								label={copy.canvas.keyboardJump}
								value={canvas.keyboardJump}
								min={2}
								max={MAX_KEYBOARD_JUMP}
								suffix={copy.canvas.bars}
								onChange={(keyboardJump) => patch('canvas', { keyboardJump })}
							/>
							<Amount
								label={copy.canvas.zoomStep}
								value={canvas.zoomStep}
								min={MIN_ZOOM_STEP}
								max={MAX_ZOOM_STEP}
								suffix={copy.canvas.times}
								onChange={(zoomStep) => patch('canvas', { zoomStep })}
							/>
							<Amount
								label={copy.canvas.scrollShare}
								value={canvas.scrollShare}
								min={5}
								max={100}
								suffix={copy.canvas.percent}
								onChange={(scrollShare) => patch('canvas', { scrollShare })}
							/>
							<Amount
								label={copy.canvas.magnetRange}
								value={canvas.magnetRange}
								min={4}
								max={MAX_LENS_REACH}
								suffix={copy.interface.pixels}
								onChange={(magnetRange) => patch('canvas', { magnetRange })}
							/>
						</Section>
						<Section title={copy.canvas.colors}>
							<Choice
								label={copy.canvas.font}
								value={canvas.font}
								options={CHART_FONT_IDS}
								labelOf={(option) => copy.canvas.fonts[option]}
								onChange={(font) => patch('canvas', { font })}
							/>
							<Paint
								label={copy.canvas.markerColor}
								value={canvas.markerColor}
								onChange={(markerColor) => patch('canvas', { markerColor })}
							/>
							<Paint
								label={copy.canvas.levelColor}
								value={canvas.levelColor}
								onChange={(levelColor) => patch('canvas', { levelColor })}
							/>
							<Paint
								label={copy.canvas.drawingAccent}
								value={canvas.drawingAccent}
								onChange={(drawingAccent) => patch('canvas', { drawingAccent })}
							/>
							<Paint
								label={copy.canvas.penColor}
								value={canvas.penColor}
								onChange={(penColor) => patch('canvas', { penColor })}
							/>
							<Paint
								label={copy.canvas.cursorInk}
								value={canvas.cursorInk}
								onChange={(cursorInk) => patch('canvas', { cursorInk })}
							/>
							<Paint
								label={copy.canvas.cursorHalo}
								value={canvas.cursorHalo}
								onChange={(cursorHalo) => patch('canvas', { cursorHalo })}
							/>
							<Palette
								label={copy.canvas.compareColors}
								values={canvas.compareColors}
								itemLabel={copy.canvas.compareColor}
								onChange={(compareColors) => patch('canvas', { compareColors })}
							/>
						</Section>
						<Section title={copy.canvas.handles}>
							<Amount
								label={copy.canvas.handleSize}
								value={canvas.handleSize}
								min={2}
								max={MAX_HANDLE_SIZE}
								suffix={copy.interface.pixels}
								onChange={(handleSize) => patch('canvas', { handleSize })}
							/>
							<Amount
								label={copy.canvas.handleReach}
								value={canvas.handleReach}
								min={2}
								max={MAX_REACH}
								suffix={copy.interface.pixels}
								onChange={(handleReach) => patch('canvas', { handleReach })}
							/>
							<Amount
								label={copy.canvas.lineReach}
								value={canvas.lineReach}
								min={1}
								max={MAX_REACH}
								suffix={copy.interface.pixels}
								onChange={(lineReach) => patch('canvas', { lineReach })}
							/>
						</Section>
					</>
				)
			}
			case 'trading': {
				const trading = settings.trading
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
								label={copy.trading.orderSize}
								value={trading.orderSize}
								min={Number.MIN_VALUE}
								max={Number.MAX_SAFE_INTEGER}
								onChange={(orderSize) => patch('trading', { orderSize })}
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
									const replaySpeed = REPLAY_SPEEDS.find(
										(speed) => String(speed) === raw,
									)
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
			case 'data': {
				const data = settings.data
				const candles = limits?.candles.max ?? Number.MAX_SAFE_INTEGER
				const instruments = limits?.instruments.max ?? Number.MAX_SAFE_INTEGER
				return (
					<>
						<Section title={copy.data.loading}>
							<Amount
								label={copy.data.pageSize}
								value={data.pageSize}
								min={50}
								max={candles}
								suffix={copy.data.bars}
								onChange={(pageSize) => patch('data', { pageSize })}
							/>
							<Amount
								label={copy.data.extraBars}
								value={data.extraBars}
								min={50}
								max={candles}
								suffix={copy.data.bars}
								onChange={(extraBars) => patch('data', { extraBars })}
							/>
							<Amount
								label={copy.data.searchResults}
								value={data.searchResults}
								min={5}
								max={instruments}
								onChange={(searchResults) => patch('data', { searchResults })}
							/>
							{limits && (
								<p className="text-xs text-muted-foreground">
									{copy.data.serverMax(limits.candles.max)}
								</p>
							)}
						</Section>
						<Section title={copy.data.refreshing}>
							<Amount
								label={copy.data.reconcile}
								value={data.reconcile}
								min={5}
								max={MAX_POLL_SECONDS}
								suffix={copy.data.seconds}
								onChange={(reconcile) => patch('data', { reconcile })}
							/>
							<Amount
								label={copy.data.refresh}
								value={data.refresh}
								min={2}
								max={MAX_POLL_SECONDS}
								suffix={copy.data.seconds}
								onChange={(refresh) => patch('data', { refresh })}
							/>
						</Section>
						<Section title={copy.data.keeping}>
							<Amount
								label={copy.data.undoSteps}
								value={data.undoSteps}
								min={10}
								max={MAX_UNDO_STEPS}
								onChange={(undoSteps) => patch('data', { undoSteps })}
							/>
							<Amount
								label={copy.data.savedLayouts}
								value={data.savedLayouts}
								min={1}
								max={MAX_SAVED}
								onChange={(savedLayouts) => patch('data', { savedLayouts })}
							/>
							<Amount
								label={copy.data.savedTemplates}
								value={data.savedTemplates}
								min={1}
								max={MAX_SAVED}
								onChange={(savedTemplates) => patch('data', { savedTemplates })}
							/>
						</Section>
					</>
				)
			}
			case 'interface': {
				const choices = settings.interface
				const locales = [
					...new Set([BROWSER_LOCALE, ...navigator.languages, choices.locale]),
				]
				return (
					<>
						<Section title={copy.interface.reading}>
							<Choice
								label={copy.interface.scale}
								value={choices.scale}
								options={UI_SCALES}
								labelOf={copy.interface.scaleOf}
								onChange={(scale) => patch('interface', { scale })}
							/>
							<Choice
								label={copy.interface.locale}
								value={choices.locale}
								options={locales}
								labelOf={(option) =>
									copy.interface.localeOf(option, localeSample(option))
								}
								onChange={(locale) => patch('interface', { locale })}
							/>
							<Choice
								label={copy.interface.motion}
								value={choices.motion}
								options={MOTIONS}
								labelOf={(option) => copy.interface.motions[option]}
								onChange={(motion) => patch('interface', { motion })}
							/>
						</Section>
						<Section title={copy.interface.layout}>
							<Choice
								label={copy.interface.toolDock}
								value={choices.toolDock}
								options={TOOL_DOCKS}
								labelOf={(option) => copy.interface.toolDocks[option]}
								onChange={(toolDock) => patch('interface', { toolDock })}
							/>
							<Amount
								label={copy.interface.editorFont}
								value={choices.editorFont}
								min={MIN_EDITOR_FONT}
								max={MAX_EDITOR_FONT}
								suffix={copy.interface.pixels}
								onChange={(editorFont) => patch('interface', { editorFont })}
							/>
							<Amount
								label={copy.interface.commandResults}
								value={choices.commandResults}
								min={1}
								max={MAX_COMMAND_RESULTS}
								onChange={(commandResults) =>
									patch('interface', { commandResults })
								}
							/>
						</Section>
						<Section title={copy.interface.header}>
							<Toggle
								label={copy.interface.headerPrice}
								checked={choices.headerPrice}
								onChange={(headerPrice) => patch('interface', { headerPrice })}
							/>
							<Toggle
								label={copy.interface.headerStatus}
								checked={choices.headerStatus}
								onChange={(headerStatus) => patch('interface', { headerStatus })}
							/>
						</Section>
						<Section title={copy.interface.footer}>
							<Toggle
								label={copy.interface.feedStatus}
								checked={choices.feedStatus}
								onChange={(feedStatus) => patch('interface', { feedStatus })}
							/>
							<fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
								<legend className="mb-1 text-sm text-muted-foreground">
									{copy.interface.ranges}
								</legend>
								<div className="flex flex-wrap gap-1">
									{RANGE_IDS.map((id) => {
										const on = choices.ranges.includes(id)
										return (
											<Button
												key={id}
												size="xs"
												variant={on ? 'secondary' : 'ghost'}
												aria-pressed={on}
												aria-label={workbenchCopy.rangeBar.ranges[id]}
												onClick={() =>
													patch('interface', {
														ranges: RANGE_IDS.filter((range) =>
															range === id
																? !on
																: choices.ranges.includes(range),
														),
													})
												}
											>
												{id}
											</Button>
										)
									})}
								</div>
							</fieldset>
						</Section>
					</>
				)
			}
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
						<Amount
							label={copy.alerts.poll}
							value={settings.alerts.poll}
							min={2}
							max={MAX_POLL_SECONDS}
							suffix={copy.data.seconds}
							onChange={(poll) => patch('alerts', { poll })}
						/>
						<Amount
							label={copy.alerts.pitch}
							value={settings.alerts.pitch}
							min={MIN_PITCH}
							max={MAX_PITCH}
							suffix={copy.alerts.hertz}
							onChange={(pitch) => patch('alerts', { pitch })}
						/>
						<Amount
							label={copy.alerts.volume}
							value={settings.alerts.volume}
							min={0}
							max={100}
							suffix={copy.canvas.percent}
							onChange={(volume) => patch('alerts', { volume })}
						/>
						<Amount
							label={copy.alerts.length}
							value={settings.alerts.length}
							min={MIN_SOUND_LENGTH}
							max={MAX_SOUND_LENGTH}
							suffix={copy.trading.milliseconds}
							onChange={(length) => patch('alerts', { length })}
						/>
						<Button
							variant="outline"
							size="sm"
							className="w-fit"
							onClick={() => playBeep(settings.alerts)}
						>
							{copy.alerts.test}
						</Button>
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
									'relative cursor-pointer rounded-md px-2.5 py-1.5 text-left text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
									tab === name &&
										'bg-accent font-medium text-accent-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-ring',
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
