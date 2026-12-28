import { workbenchCopy } from '../../copy'
import {
	DATE_FORMATS,
	LABEL_MODES,
	LINE_MODES,
	NEWS_LEVELS,
	VISIBILITIES,
} from '../../state/chart-settings'
import type { DateFormat } from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Choice, Section, Toggle } from '../settings-fields'

import { visibilityLabel } from './visibility-label'

const DATE_SAMPLES: Readonly<Record<DateFormat, string>> = {
	dMonYy: "29 Sep '97",
	isoDate: '1997-09-29',
	dmy: '29/09/1997',
	mdy: '09/29/1997',
}

export const ScalesTab = () => {
	const copy = workbenchCopy.chartSettings
	const { scales } = useChartSettings()
	const { patch } = chartSettingsStore
	const lineModeLabel = (option: (typeof LINE_MODES)[number]) => copy.scales.lineModes[option]
	return (
		<>
			<Section title={copy.scales.priceScale}>
				<Choice
					label={copy.scales.currencyUnit}
					value={scales.currencyUnit}
					options={VISIBILITIES}
					labelOf={visibilityLabel}
					onChange={(currencyUnit) => patch('scales', { currencyUnit })}
				/>
				<Choice
					label={copy.scales.scaleButtons}
					value={scales.scaleButtons}
					options={VISIBILITIES}
					labelOf={visibilityLabel}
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
					labelOf={lineModeLabel}
					onChange={(prevDayClose) => patch('scales', { prevDayClose })}
				/>
				<Choice
					label={copy.scales.highLow}
					value={scales.highLow}
					options={LINE_MODES}
					labelOf={lineModeLabel}
					onChange={(highLow) => patch('scales', { highLow })}
				/>
				<Choice
					label={copy.scales.bidAsk}
					value={scales.bidAsk}
					options={LINE_MODES}
					labelOf={lineModeLabel}
					onChange={(bidAsk) => patch('scales', { bidAsk })}
				/>
			</Section>
			<Section title={copy.scales.timeScale}>
				<Choice
					label={copy.scales.news}
					value={scales.news}
					options={NEWS_LEVELS}
					labelOf={(option) => copy.scales.newsLevels[option]}
					onChange={(news) => patch('scales', { news })}
				/>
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
