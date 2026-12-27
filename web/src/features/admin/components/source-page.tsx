import {
	IconDatabasePlus,
	IconKey,
	IconPencil,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlugConnected,
	IconPlus,
} from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { DetailDialog } from '@ui/form-dialog'
import { ProviderLogo } from '@ui/provider-logo'
import { Status } from '@ui/status'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { missingSeries, resolutionOrder } from '../engine/collection'
import { secretNameOf } from '../engine/provider-fields'
import {
	useAdminInstruments,
	useAdminMutation,
	useProviders,
	useSources,
	useTargets,
} from '../hooks/use-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { SourceForm } from './source-form'
import { SeriesInspector } from './series-inspector'
import { InstrumentLine } from './instrument-line'
import { InstrumentBrowser } from './instrument-browser'

const BackToSources = () => (
	<Button asChild variant="outline" size="sm">
		<Link to="/admin/sources">{copy.common.back}</Link>
	</Button>
)

export const SourcePage = ({
	sourceId,
	selected,
}: {
	sourceId: string
	selected: string | undefined
}) => {
	const canOpenSecrets = useCan('manage_secrets')
	const navigate = useNavigate()
	const sources = useSources()
	const providers = useProviders()
	const instruments = useAdminInstruments()
	const targets = useTargets()
	const canManage = useCan('manage_sources')
	const [browsing, setBrowsing] = useState(false)
	const [editing, setEditing] = useState(false)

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
	const complete = useAdminMutation(
		(args: { instrumentIds: string[]; resolutions: string[] }) =>
			adminApi.createTargets(args.instrumentIds, args.resolutions),
		{ success: (result) => `${result.created} ${copy.sources.seriesAdded}` },
	)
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

	if (sources.isPending) return <PageLoading />
	const source = sources.data?.find((item) => item.id === sourceId)
	if (!source) {
		return (
			<>
				<PageHeader trail={trail} title={copy.sources.title} />
				<PageNotice action={<BackToSources />}>{copy.common.notFound}</PageNotice>
			</>
		)
	}

	const provider = providers.data?.find((item) => item.type === source.provider)
	const collectable = provider ? [...provider.live, ...provider.resolutions] : []
	const order = resolutionOrder(() => collectable)
	const own = (instruments.data ?? [])
		.filter((item) => item.source === source.name)
		.toSorted((a, b) => a.symbol.localeCompare(b.symbol))
	const seriesOf = (instrumentId: string) =>
		(targets.data ?? [])
			.filter((item) => item.instrumentId === instrumentId)
			.toSorted((a, b) => order(a) - order(b))
	const fields = provider?.fields ?? []
	const missing = missingSeries(
		own.map((item) => item.id),
		collectable,
		targets.data ?? [],
	)

	return (
		<>
			<PageHeader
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
						{!source.enabled && <Status level="off">{copy.sources.pausedNote}</Status>}
						<span>
							{copy.common.updated} {source.updatedAt.toLocaleString()}
						</span>
					</>
				}
				actions={
					<>
						{canManage && provider && (
							<Button variant="outline" size="sm" onClick={() => setEditing(true)}>
								<IconPencil aria-hidden="true" />
								{copy.sources.edit}
							</Button>
						)}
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
							title={`${copy.common.delete} ${source.name}?`}
							question={copy.sources.confirmDelete}
							blocked={
								own.length > 0 &&
								fill(copy.sources.deleteBlocked, {
									instruments: count(
										own.length,
										copy.sources.instrument.one,
										copy.sources.instrument.many,
									),
								})
							}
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
				<section aria-label={copy.sources.settings}>
					<dl className="grid gap-x-6 gap-y-4 rounded-xl border bg-card px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
						{fields.map((field) => {
							const value = source.config[field.key]
							const secret = field.secret ? secretNameOf(value) : undefined
							return (
								<div key={field.key} className="flex min-w-0 flex-col gap-0.5">
									<dt className="text-xs text-muted-foreground">{field.label}</dt>
									<dd className="truncate" title={secret ?? value}>
										{secret && canOpenSecrets ? (
											<Link
												to="/admin/secrets"
												className="inline-flex items-center gap-1 font-mono text-xs hover:underline"
											>
												<IconKey aria-hidden="true" className="size-3.5" />
												{secret}
											</Link>
										) : (
											(secret ?? value ?? '—')
										)}
									</dd>
								</div>
							)
						})}
					</dl>
				</section>
			)}

			<PageSection
				title={
					<>
						{copy.sources.instrumentsHeading}{' '}
						<span className="font-normal text-muted-foreground">({own.length})</span>
					</>
				}
				actions={
					<>
						{missing.resolutions.length > 0 && (
							<Button
								size="sm"
								variant="outline"
								disabled={complete.isPending}
								title={missing.resolutions.join(', ')}
								onClick={() => complete.mutate(missing)}
							>
								<IconDatabasePlus aria-hidden="true" />
								{copy.sources.collectMissing}
							</Button>
						)}
						<Button size="sm" onClick={() => setBrowsing(true)}>
							<IconPlus aria-hidden="true" />
							{copy.sources.browse}
						</Button>
					</>
				}
			>
				{browsing && (
					<InstrumentBrowser source={source} onClose={() => setBrowsing(false)} />
				)}
				{own.length === 0 ? (
					<PageNotice
						title={copy.sources.instrumentsEmpty}
						action={
							<Button size="sm" onClick={() => setBrowsing(true)}>
								<IconPlus aria-hidden="true" />
								{copy.sources.browse}
							</Button>
						}
					>
						{copy.sources.instrumentsEmptyHint}
					</PageNotice>
				) : (
					<ul className="divide-y overflow-hidden rounded-xl border bg-card">
						{own.map((item) => {
							const series = seriesOf(item.id)
							return (
								<InstrumentLine
									key={item.id}
									instrument={item}
									series={series}
									action={
										<ConfirmButton
											compact
											label={`${copy.common.delete} ${item.symbol}`}
											question={fill(copy.sources.confirmInstrument, {
												series: count(
													series.length,
													copy.sources.seriesCount.one,
													copy.sources.seriesCount.many,
												),
											})}
											onConfirm={() => removeInstrument.mutate(item.id)}
										/>
									}
								/>
							)
						})}
					</ul>
				)}
			</PageSection>
			{editing && provider && (
				<DetailDialog
					title={fill(copy.sources.editTitle, { name: source.name })}
					description={copy.sources.editDescription}
					onClose={() => setEditing(false)}
				>
					<SourceForm
						editing={{ source, fields: provider.fields }}
						onSaved={() => setEditing(false)}
					/>
				</DetailDialog>
			)}
			<SeriesInspector selected={selected} />
		</>
	)
}
