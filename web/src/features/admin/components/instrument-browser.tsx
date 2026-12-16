import { useState } from 'react'

import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Input } from '@ui/input'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import type { AdminSource } from '../api/admin-api'
import { useAdminMutation, useRemoteInstruments } from '../hooks/use-admin'
import { useDebounced } from '../hooks/use-debounced'
import { useAdminCopy } from '../locales'

const SEARCH_DELAY_MS = 400

export const InstrumentBrowser = ({
	source,
	onClose,
}: {
	source: AdminSource
	onClose: () => void
}) => {
	const copy = useAdminCopy()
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
		<div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
			<div className="flex items-center gap-2">
				<Input
					className="max-w-sm"
					placeholder={copy.sources.search}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
				/>
				<Button
					disabled={picked.size === 0 || register.isPending}
					onClick={() =>
						register.mutate([...picked], {
							onSuccess: (result) => {
								setPicked(new Set())
								if (result.missing.length > 0) {
									toast.error(
										`${result.missing.join(', ')} ${copy.sources.missingSymbols}`,
									)
								}
							},
						})
					}
				>
					{copy.sources.register} ({picked.size})
				</Button>
				<Button variant="ghost" onClick={onClose}>
					{copy.sources.close}
				</Button>
			</div>
			{remote.isPending && (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			)}
			{remote.isError && <p className="text-sm text-destructive">{copy.errors.generic}</p>}
			<ul className="grid max-h-72 grid-cols-1 gap-x-4 overflow-auto md:grid-cols-2">
				{(remote.data ?? []).slice(0, 200).map((item) => (
					<li key={item.symbol}>
						<label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
							<input
								type="checkbox"
								disabled={item.registered || !item.tradeable}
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
							{!item.tradeable && !item.registered && (
								<span className="ml-auto text-xs text-muted-foreground">
									{copy.sources.notTradeable}
								</span>
							)}
						</label>
					</li>
				))}
			</ul>
		</div>
	)
}
