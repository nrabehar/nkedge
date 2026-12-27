import { useMemo } from 'react'

import { SearchSelect } from '@ui/search-select'

import { workbenchCopy } from '../copy'
import { timezones } from '../engine/time-format'
import type { TimeFormat } from '../engine/time-format'
import { useClock } from '../hooks/use-clock'
import { BROWSER_ZONE } from '../state/chart-settings'
import { chartSettingsStore } from '../state/chart-settings-store'

const CENTRES = [
	'UTC',
	'Europe/London',
	'America/New_York',
	'Asia/Tokyo',
	'Europe/Frankfurt',
	'Asia/Singapore',
	'Australia/Sydney',
]

const nameOf = (zone: string): string => zone.replaceAll('_', ' ')

export const ZoneClock = ({ format }: { format: TimeFormat }) => {
	const copy = workbenchCopy.rangeBar.zones
	const clock = useClock(format)
	const options = useMemo(
		() => [
			{ value: BROWSER_ZONE, label: copy.mine, group: copy.usual },
			...CENTRES.map((zone) => ({ value: zone, label: nameOf(zone), group: copy.usual })),
			...timezones()
				.filter((zone) => !CENTRES.includes(zone))
				.map((zone) => ({ value: zone, label: nameOf(zone), group: copy.all })),
		],
		[copy],
	)
	return (
		<SearchSelect
			options={options}
			value={format.timezone}
			onValueChange={(timezone) => chartSettingsStore.patch('symbol', { timezone })}
			aria-label={copy.title}
			triggerClass="h-6 shrink-0 cursor-pointer rounded-md px-1.5 font-data text-muted-foreground whitespace-nowrap tabular-nums outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			trigger={
				<span>
					{clock.time} {clock.zone}
				</span>
			}
		/>
	)
}
