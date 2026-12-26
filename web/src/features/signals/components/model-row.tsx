import { IconPencil } from '@tabler/icons-react'

import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { Switch } from '@ui/switch'

import type { Model } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { StatusStrip } from './status-strip'

type ModelRowProps = {
	model: Model
	blocked: boolean
	onEdit: () => void
	onToggle: (enabled: boolean) => void
	onDelete: () => void
}

export const ModelRow = ({ model, blocked, onEdit, onToggle, onDelete }: ModelRowProps) => {
	const copy = signalsCopy.models
	return (
		<li className="group grid grid-cols-[auto_1fr_auto] items-start gap-x-4 gap-y-3 py-4 md:grid-cols-[auto_minmax(0,14rem)_minmax(0,1fr)_auto]">
			<span className="pt-0.5">
				<Switch
					checked={model.enabled}
					label={copy.enableOne(model.name)}
					onChange={onToggle}
				/>
			</span>
			<span className="flex min-w-0 flex-col gap-0.5">
				<span className="truncate font-medium">{model.name}</span>
				<span className="truncate text-xs text-muted-foreground">
					{model.strategy}
					<span className="mx-1.5 text-border">/</span>
					<span className="font-data">
						{model.resolutions.length === 0
							? copy.allResolutions
							: model.resolutions.join(' ')}
					</span>
				</span>
			</span>
			<span className="col-span-3 row-start-2 md:col-span-1 md:row-start-auto md:pt-1.5">
				<StatusStrip counts={model.tracks} />
			</span>
			<span className="col-start-3 row-start-1 flex md:col-start-auto md:row-start-auto md:opacity-60 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={copy.editOne(model.name)}
					title={copy.editOne(model.name)}
					onClick={onEdit}
				>
					<IconPencil />
				</Button>
				<ConfirmButton compact label={copy.deleteOne(model.name)} onConfirm={onDelete} />
			</span>
			{blocked && (
				<p className="col-span-full flex flex-wrap items-center gap-2 border-l-2 border-warning pl-3 text-sm text-warning">
					{copy.hasSignals}
					{model.enabled && (
						<Button size="xs" variant="outline" onClick={() => onToggle(false)}>
							{copy.disableInstead}
						</Button>
					)}
				</p>
			)}
		</li>
	)
}
