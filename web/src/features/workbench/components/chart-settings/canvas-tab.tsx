import { CHART_FONT_IDS } from '@/shared/charts/chart-options'

import { workbenchCopy } from '../../copy'
import {
	COLOR_VISIONS,
	MAX_HANDLE_SIZE,
	MAX_KEYBOARD_JUMP,
	MAX_LENS_REACH,
	MAX_MARGIN,
	MAX_REACH,
	MAX_RIGHT_BARS,
	MAX_TEXT_SIZE,
	MAX_VOLUME_HEIGHT,
	MAX_WATERMARK_SIZE,
	MAX_ZOOM_STEP,
	MIN_TEXT_SIZE,
	MIN_VOLUME_HEIGHT,
	MIN_WATERMARK_SIZE,
	MIN_ZOOM_STEP,
	VISIBILITIES,
	WATERMARKS,
} from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Choice, Paint, Palette, Section, Toggle } from '../settings-fields'

import { visibilityLabel } from './visibility-label'

export const CanvasTab = () => {
	const copy = workbenchCopy.chartSettings
	const { canvas } = useChartSettings()
	const { patch } = chartSettingsStore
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
					label={copy.canvas.sessions}
					checked={canvas.sessions}
					onChange={(sessions) => patch('canvas', { sessions })}
				/>
				{canvas.sessions && (
					<>
						<Paint
							label={copy.canvas.tokyo}
							value={canvas.tokyoColor}
							onChange={(tokyoColor) => patch('canvas', { tokyoColor })}
						/>
						<Paint
							label={copy.canvas.london}
							value={canvas.londonColor}
							onChange={(londonColor) => patch('canvas', { londonColor })}
						/>
						<Paint
							label={copy.canvas.newYork}
							value={canvas.newYorkColor}
							onChange={(newYorkColor) => patch('canvas', { newYorkColor })}
						/>
					</>
				)}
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
					labelOf={visibilityLabel}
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
					onChange={(watermarkOpacity) => patch('canvas', { watermarkOpacity })}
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
