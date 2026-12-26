import { workbenchCopy } from '../../copy'
import { resolveLocale } from '../../engine/format'
import {
	BROWSER_LOCALE,
	MAX_COMMAND_RESULTS,
	MAX_EDITOR_FONT,
	MIN_EDITOR_FONT,
	MOTIONS,
	UI_SCALES,
} from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Choice, Section, Toggle } from '../settings-fields'

import { RangeChoices } from './range-choices'

const LOCALE_SAMPLE = 1234567.89

const localeSample = (choice: string): string =>
	new Intl.NumberFormat(resolveLocale(choice, navigator.languages), {
		minimumFractionDigits: 2,
	}).format(LOCALE_SAMPLE)

export const InterfaceTab = () => {
	const copy = workbenchCopy.chartSettings
	const choices = useChartSettings().interface
	const { patch } = chartSettingsStore
	const locales = [...new Set([BROWSER_LOCALE, ...navigator.languages, choices.locale])]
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
					labelOf={(option) => copy.interface.localeOf(option, localeSample(option))}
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
					onChange={(commandResults) => patch('interface', { commandResults })}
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
				<RangeChoices selected={choices.ranges} />
			</Section>
		</>
	)
}
