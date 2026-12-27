import { useState } from 'react'

import { FormDialog } from '@ui/form-dialog'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Input } from '@ui/input'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import type { AdminSource } from '../api/admin-api'
import { useAdminMutation, useRemoteInstruments } from '../hooks/use-admin'
import { useDebounced } from '$/use-debounced'
import { adminCopy as copy, fill } from '../copy'

const SEARCH_DELAY_MS = 400

export const InstrumentBrowser = ({
	source,
	onClose,
}: {
	source: AdminSource
	onClose: () => void
}) => {
	const [query, setQuery] = useState('')
	const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
	const term = useDebounced(query.trim(), SEARCH_DELAY_MS)
	const remote = useRemoteInstruments(term === '' ? undefined : source.id, term)

	const register = useAdminMutation(
		(symbols: string[]) => adminApi.registerInstruments(source.id, symbols),
		{
			success: (result) => `${result.registered.length} ${copy.sources.registeredCount}`,
		},
	)

	const toggle = (symbol: string) => {
		const next = new Set(picked)
		if (next.has(symbol)) next.delete(symbol)
		else next.add(symbol)
		setPicked(next)
	}

	return (
		<FormDialog
			size="lg"
			title={fill(copy.sources.browseTitle, { source: source.name })}
			description={copy.sources.browseHint}
			submitLabel={
				picked.size === 0
					? copy.sources.register
					: `${copy.sources.register} (${picked.size})`
			}
			pending={register.isPending}
			dirty={picked.size > 0}
			disabled={picked.size === 0}
			disabledReason={copy.sources.pickFirst}
			onClose={onClose}
			onSubmit={() =>
				register.mutate([...picked], {
					onSuccess: (result) => {
						setPicked(new Set())
						if (result.missing.length > 0) {
							toast.error(
								`${result.missing.join(', ')} ${copy.sources.missingSymbols}`,
							)
							return
						}
						onClose()
					},
				})
			}
		>
			<Input
				type="search"
				aria-label={copy.sources.search}
				placeholder={copy.sources.search}
				value={query}
				onChange={(event) => {
					event.stopPropagation()
					setQuery(event.target.value)
				}}
			/>
			{term !== '' && remote.isPending && (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			)}
			{remote.isError && <p className="text-sm text-destructive">{copy.errors.generic}</p>}
			{remote.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.sources.noneFound}</p>
			)}
			<ul className="grid min-h-64 grid-cols-1 content-start gap-x-6 md:grid-cols-2">
				{(remote.data ?? []).slice(0, 200).map((item) => (
					<li key={item.symbol}>
						<label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
							<input
								type="checkbox"
								disabled={item.registered}
								checked={item.registered || picked.has(item.symbol)}
								onChange={() => toggle(item.symbol)}
							/>
							<InstrumentIcon instrument={item} />
							<span className="font-mono">{item.symbol}</span>
							<span className="truncate text-muted-foreground">{item.name}</span>
							{item.registered && (
								<span className="ml-auto text-xs text-muted-foreground">
									{copy.sources.registered}
								</span>
							)}
							{item.status !== 'unknown' && !item.registered && (
								<span className="ml-auto text-xs text-muted-foreground">
									{copy.sources.market[item.status]}
								</span>
							)}
						</label>
					</li>
				))}
			</ul>
		</FormDialog>
	)
}
