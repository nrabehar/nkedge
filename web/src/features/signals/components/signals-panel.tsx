import { IconX } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Segmented } from '@ui/segmented'

import type { Signal } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { activeGroups, dayGroups } from '../engine/panel-groups'
import { isActive } from '../engine/signal-cache'
import { formatDay } from '../engine/signal-format'
import { useSignalList } from '../hooks/use-signals'
import { useSignalStream } from '../hooks/use-signal-stream'
import { EngineFooter } from './engine-footer'
import { SignalDrawer } from './signal-drawer'
import { SignalList } from './signal-list'
import { StreamBeacon } from './stream-beacon'

type Filter = 'active' | 'all'

type SignalsPanelProps = {
	activeInstrumentId: string | undefined
	onShow: (signal: Signal) => void
	onClose: () => void
}

export const SignalsPanel = ({ activeInstrumentId, onShow, onClose }: SignalsPanelProps) => {
	const copy = signalsCopy.panel
	const [filter, setFilter] = useState<Filter>('active')
	const [explained, setExplained] = useState<Signal>()
	const signals = useSignalList()
	const stream = useSignalStream()
	const all = signals.data ?? []
	const active = all.filter(isActive)
	const groups =
		filter === 'active' ? activeGroups(active, copy.groups) : dayGroups(all, formatDay)

	return (
		<aside
			aria-label={copy.title}
			className="flex h-full w-80 shrink-0 flex-col border-l bg-background"
		>
			<header className="flex items-center gap-3 px-3 pt-3 pb-2">
				<h2 className="font-semibold">{copy.title}</h2>
				<StreamBeacon state={stream} />
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={copy.close}
					onClick={onClose}
					className="ml-auto"
				>
					<IconX />
				</Button>
			</header>
			<div className="px-3 pb-2">
				<Segmented
					label={copy.filter}
					value={filter}
					onChange={setFilter}
					options={[
						{ value: 'active', label: copy.filters.active, badge: active.length },
						{ value: 'all', label: copy.filters.all },
					]}
				/>
			</div>
			{signals.isError && <p className="px-3 py-6 text-sm text-destructive">{copy.failed}</p>}
			{signals.isSuccess && groups.length === 0 && (
				<p className="flex-1 px-3 py-8 text-xs leading-relaxed text-muted-foreground">
					{filter === 'active' ? copy.quiet : copy.empty}
				</p>
			)}
			{signals.isSuccess && groups.length > 0 && (
				<SignalList
					groups={groups}
					known={all}
					activeInstrumentId={activeInstrumentId}
					onShow={onShow}
					onExplain={setExplained}
				/>
			)}
			<EngineFooter />
			{explained && (
				<SignalDrawer
					key={explained.id}
					signal={explained}
					practice={false}
					onClose={() => setExplained(undefined)}
				/>
			)}
		</aside>
	)
}
