import { useState } from 'react'

import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { useAdminInstruments, useAdminMutation, useProviders, useSources } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { ConfirmButton } from './confirm-button'
import { ProviderLogo } from '@ui/provider-logo'
import { InstrumentBrowser } from './instrument-browser'
import { SourceForm } from './source-form'

export const SourcesTab = () => {
	const copy = useAdminCopy()
	const sources = useSources()
	const providers = useProviders()
	const instruments = useAdminInstruments()
	const [browsing, setBrowsing] = useState<string>()

	const toggle = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			adminApi.updateSource(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)
	const remove = useAdminMutation((id: string) => adminApi.deleteSource(id), {
		success: () => copy.common.deleted,
	})
	const removeInstrument = useAdminMutation((id: string) => adminApi.deleteInstrument(id), {
		success: () => copy.common.deleted,
	})
	const test = useAdminMutation((id: string) => adminApi.testSource(id), {
		success: (result) => {
			if (result.ok) return copy.sources.testOk
			toast.error(copy.sources.testFailed, result.message)
			return undefined
		},
	})

	return (
		<div className="flex flex-col gap-4">
			<SourceForm />
			{sources.isPending && (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			)}
			{sources.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.common.empty}</p>
			)}
			{(sources.data ?? []).map((source) => (
				<div key={source.id} className="flex flex-col gap-2 rounded-lg border p-3">
					<div className="flex flex-wrap items-center gap-2">
						<ProviderLogo
							label={source.provider}
							logo={
								providers.data?.find((item) => item.type === source.provider)?.logo
							}
						/>
						<span className="font-medium">{source.name}</span>
						<span className="rounded bg-muted px-1.5 py-0.5 text-xs">
							{source.provider}
						</span>
						<span className="text-xs text-muted-foreground">
							{source.instruments} {copy.sources.instruments}
						</span>
						<span
							className={
								source.enabled
									? 'text-xs text-emerald-600'
									: 'text-xs text-muted-foreground'
							}
						>
							{source.enabled ? copy.common.enabled : copy.common.disabled}
						</span>
						<span className="ml-auto flex flex-wrap gap-1">
							<Button
								variant="outline"
								size="sm"
								disabled={test.isPending}
								onClick={() => test.mutate(source.id)}
							>
								{copy.sources.test}
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={() =>
									setBrowsing(browsing === source.id ? undefined : source.id)
								}
							>
								{copy.sources.browse}
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={() =>
									toggle.mutate({ id: source.id, enabled: !source.enabled })
								}
							>
								{source.enabled ? copy.common.disable : copy.common.enable}
							</Button>
							<ConfirmButton
								label={copy.common.delete}
								onConfirm={() => remove.mutate(source.id)}
							/>
						</span>
					</div>
					<ul className="flex flex-col divide-y">
						{(instruments.data ?? [])
							.filter((item) => item.source === source.name)
							.map((item) => (
								<li
									key={item.id}
									className="flex items-center gap-2 py-1.5 text-sm"
								>
									<InstrumentIcon instrument={item} />
									<span className="font-mono">{item.symbol}</span>
									<span className="truncate text-muted-foreground">
										{item.name}
									</span>
									<span className="rounded bg-muted px-1.5 py-0.5 text-xs">
										{item.type}
									</span>
									<span className="ml-auto">
										<ConfirmButton
											label={copy.common.delete}
											onConfirm={() => removeInstrument.mutate(item.id)}
										/>
									</span>
								</li>
							))}
					</ul>
					{browsing === source.id && (
						<InstrumentBrowser source={source} onClose={() => setBrowsing(undefined)} />
					)}
				</div>
			))}
		</div>
	)
}
