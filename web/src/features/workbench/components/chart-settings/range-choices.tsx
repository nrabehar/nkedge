import { Button } from '@ui/button'

import { workbenchCopy } from '../../copy'
import { RANGE_IDS } from '../../engine/ranges'
import type { RangeId } from '../../engine/ranges'
import { chartSettingsStore } from '../../state/chart-settings-store'

const toggled = (selected: readonly RangeId[], id: RangeId, on: boolean): RangeId[] =>
	RANGE_IDS.filter((range) => (range === id ? !on : selected.includes(range)))

export const RangeChoices = ({ selected }: { selected: readonly RangeId[] }) => (
	<fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
		<legend className="mb-1 text-sm text-muted-foreground">
			{workbenchCopy.chartSettings.interface.ranges}
		</legend>
		<div className="flex flex-wrap gap-1">
			{RANGE_IDS.map((id) => {
				const on = selected.includes(id)
				return (
					<Button
						key={id}
						size="xs"
						variant={on ? 'secondary' : 'ghost'}
						aria-pressed={on}
						aria-label={workbenchCopy.rangeBar.ranges[id]}
						onClick={() =>
							chartSettingsStore.patch('interface', {
								ranges: toggled(selected, id, on),
							})
						}
					>
						{id}
					</Button>
				)
			})}
		</div>
	</fieldset>
)
