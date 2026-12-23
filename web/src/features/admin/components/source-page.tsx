import {
	IconKey,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlugConnected,
	IconPlus,
} from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { ProviderLogo } from '@ui/provider-logo'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { resolutionOrder } from '../engine/collection'
import { secretNameOf } from '../engine/provider-fields'
import {
	useAdminInstruments,
	useAdminMutation,
	useProviders,
	useSources,
	useTargets,
} from '../hooks/use-admin'
import { pickMiddle } from '../engine/signal'
import { adminCopy as copy } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice, AdminPanel, AdminSection } from './admin-header'
import { ConfirmButton } from './confirm-button'
import { SeriesTrace } from './channel'
import { InstrumentBrowser } from './instrument-browser'
import { EnabledBadge, StateDot } from './state-badge'

const BackToSources = () => (
	<Button asChild variant="outline" size="sm">
		<Link to="/admin/sources">{copy.common.back}</Link>
	</Button>
)

export const SourcePage = ({ sourceId }: { sourceId: string }) => {
	const navigate = useNavigate()
	const sources = useSources()
	const providers = useProviders()
	const instruments = useAdminInstruments()
	const targets = useTargets()
	const [browsing, setBrowsing] = useState(false)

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

	const trail = [
		<Link key="sources" to="/admin/sources">
			{copy.sources.title}
		</Link>,
	]

	if (sources.isPending) return <AdminLoading />
	const source = sources.data?.find((item) => item.id === sourceId)
	if (!source) {
		return (
			<>
				<AdminHeader trail={trail} title={copy.sources.title} />
				<AdminNotice action={<BackToSources />}>{copy.common.notFound}</AdminNotice>
			</>
		)
	}

	const provider = providers.data?.find((item) => item.type === source.provider)
	const order = resolutionOrder(() => provider?.resolutions)
	const own = (instruments.data ?? [])
		.filter((item) => item.source === source.name)
		.toSorted((a, b) => a.symbol.localeCompare(b.symbol))
	const seriesOf = (instrumentId: string) =>
		(targets.data ?? [])
			.filter((item) => item.instrumentId === instrumentId)
			.toSorted((a, b) => order(a) - order(b))
	const fields = provider?.fields ?? []

	return (
		<>
			<AdminHeader
				trail={trail}
				title={
					<>
						<ProviderLogo
							label={provider?.label ?? source.provider}
							logo={provider?.logo}
							className="size-6"
						/>
						{source.name}
					</>
				}
				meta={
					<>
						<span>{provider?.label ?? source.provider}</span>
						<EnabledBadge
							enabled={source.enabled}
							on={copy.common.enabled}
							off={copy.common.disabled}
						/>
						<span>
							{copy.common.updated} {source.updatedAt.toLocaleString()}
						</span>
					</>
				}
				actions={
					<>
						<Button
							variant="outline"
							size="sm"
							disabled={test.isPending}
							onClick={() => test.mutate(source.id)}
						>
							<IconPlugConnected aria-hidden="true" />
							{copy.sources.test}
						</Button>
						<Button
							variant="outline"
							size="sm"
							disabled={toggle.isPending}
							onClick={() =>
								toggle.mutate({ id: source.id, enabled: !source.enabled })
							}
						>
							{source.enabled ? (
								<IconPlayerPause aria-hidden="true" />
							) : (
								<IconPlayerPlay aria-hidden="true" />
							)}
							{source.enabled ? copy.common.disable : copy.common.enable}
						</Button>
						<ConfirmButton
							label={copy.common.delete}
							question={copy.sources.confirmDelete}
							onConfirm={() =>
								remove.mutate(source.id, {
									onSuccess: () => void navigate({ to: '/admin/sources' }),
								})
							}
						/>
					</>
				}
			/>

			{fields.length > 0 && (
				<AdminPanel>
					<dl className="grid gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
						{fields.map((field) => {
							const value = source.config[field.key]
							const secret = field.secret ? secretNameOf(value) : undefined
							return (
								<div key={field.key} className="flex min-w-0 flex-col gap-0.5">
									<dt className="text-xs text-muted-foreground">{field.label}</dt>
									<dd className="truncate" title={secret ?? value}>
										{secret ? (
											<Link
												to="/admin/secrets"
												className="inline-flex items-center gap-1 font-mono text-xs hover:underline"
											>
												<IconKey aria-hidden="true" className="size-3.5" />
												{secret}
											</Link>
										) : (
											(value ?? '—')
										)}
									</dd>
								</div>
							)
						})}
					</dl>
				</AdminPanel>
			)}

			<AdminSection
				title={
					<>
						{copy.sources.instrumentsHeading}{' '}
						<span className="font-normal text-muted-foreground">({own.length})</span>
					</>
				}
				actions={
					<Button
						size="sm"
						variant={browsing ? 'secondary' : 'default'}
						aria-expanded={browsing}
						onClick={() => setBrowsing(!browsing)}
					>
						<IconPlus aria-hidden="true" />
						{copy.sources.browse}
					</Button>
				}
			>
				{browsing && (
					<InstrumentBrowser source={source} onClose={() => setBrowsing(false)} />
				)}
				{own.length === 0 ? (
					<AdminNotice>{copy.sources.instrumentsEmpty}</AdminNotice>
				) : (
					<AdminPanel>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead className="border-b text-left text-xs text-muted-foreground">
									<tr>
										<th className="px-4 py-2 font-medium">
											{copy.sources.symbol}
										</th>
										<th className="px-4 py-2 font-medium">
											{copy.sources.type}
										</th>
										<th className="hidden w-36 px-4 py-2 font-medium md:table-cell">
											<span className="sr-only">{copy.sources.trace}</span>
										</th>
										<th className="px-4 py-2 font-medium">
											{copy.sources.series}
										</th>
										<th className="relative px-4 py-2">
											<span className="sr-only">{copy.common.actions}</span>
										</th>
									</tr>
								</thead>
								<tbody className="divide-y">
									{own.map((item) => {
										const series = seriesOf(item.id)
										const summary = pickMiddle(series)
										return (
											<tr key={item.id} className="hover:bg-muted/30">
												<td className="px-4 py-2">
													<span className="flex items-center gap-2">
														<InstrumentIcon instrument={item} />
														<span className="font-mono">
															{item.symbol}
														</span>
														<span className="truncate text-muted-foreground">
															{item.name}
														</span>
													</span>
												</td>
												<td className="px-4 py-2 text-xs text-muted-foreground">
													{item.type}
												</td>
												<td className="hidden px-4 py-2 md:table-cell">
													{summary && (
														<SeriesTrace
															target={summary}
															className="h-7 w-28"
														/>
													)}
												</td>
												<td className="px-4 py-2">
													<ul className="flex flex-wrap gap-1">
														{series.map((target) => (
															<li key={target.id}>
																<Link
																	to="/admin"
																	search={{ series: target.id }}
																	aria-label={`${target.symbol} ${target.resolution}: ${copy.monitor.states[target.state]}`}
																	className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-xs outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring"
																>
																	<StateDot
																		state={target.state}
																	/>
																	{target.resolution}
																</Link>
															</li>
														))}
													</ul>
												</td>
												<td className="px-4 py-2 text-right">
													<ConfirmButton
														compact
														label={`${copy.common.delete} ${item.symbol}`}
														onConfirm={() =>
															removeInstrument.mutate(item.id)
														}
													/>
												</td>
											</tr>
										)
									})}
								</tbody>
							</table>
						</div>
					</AdminPanel>
				)}
			</AdminSection>
		</>
	)
}
