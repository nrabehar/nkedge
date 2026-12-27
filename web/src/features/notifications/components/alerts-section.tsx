import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { matchesText, PAGE_ROWS, showsFilters } from '$/listing'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { Input } from '@ui/input'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'

import type { ServerAlert } from '../api/alerts-api'
import { notificationsCopy } from '../copy'
import { alertSentence } from '../engine/words'
import { useAlertOptions, useAlerts, useRemoveAlerts } from '../hooks/use-alerts'
import { useChannels } from '../hooks/use-channels'

import { AlertForm } from './alert-form'
import { AlertRow } from './alert-row'

const copy = notificationsCopy.alerts
const FILTERS = ['all', 'on', 'off'] as const
type Filter = (typeof FILTERS)[number]

export const AlertsSection = () => {
	const now = useNow(30_000)
	const alerts = useAlerts()
	const options = useAlertOptions()
	const channels = useChannels()
	const removeMany = useRemoveAlerts()
	const [form, setForm] = useState<{ alert?: ServerAlert }>()
	const [filter, setFilter] = useState<Filter>('all')
	const [query, setQuery] = useState('')
	const [shown, setShown] = useState(PAGE_ROWS)

	if (alerts.isPending) return <PageLoading />
	if (alerts.isError)
		return (
			<PageNotice
				action={
					<Button size="sm" variant="outline" onClick={() => void alerts.refetch()}>
						{notificationsCopy.bell.retry}
					</Button>
				}
			>
				{copy.failed}
			</PageNotice>
		)

	const all = alerts.data
	const off = all.filter((alert) => !alert.enabled)
	const found = all.filter(
		(alert) =>
			(filter === 'all' || alert.enabled === (filter === 'on')) &&
			matchesText(`${alert.name} ${alertSentence(alert)}`, query),
	)
	const full = options.data !== undefined && all.length >= options.data.max
	const create = (
		<Button size="sm" disabled={full} onClick={() => setForm({})}>
			<IconPlus />
			{copy.create}
		</Button>
	)

	return (
		<div className="flex flex-col gap-4">
			{all.length === 0 ? (
				<PageNotice title={copy.empty} action={create}>
					{copy.emptyText}
				</PageNotice>
			) : (
				<>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex flex-wrap items-center gap-3">
							{showsFilters(all.length, filter !== 'all' || query !== '') ? (
								<>
									<Input
										type="search"
										aria-label={copy.search}
										placeholder={copy.search}
										value={query}
										className="w-52"
										onChange={(event) => setQuery(event.target.value)}
									/>
									<Segmented<Filter>
										label={copy.filter}
										value={filter}
										options={FILTERS.map((value) => ({
											value,
											label: copy.filters[value],
										}))}
										onChange={setFilter}
									/>
								</>
							) : (
								<p className="text-sm text-muted-foreground tabular-nums">
									{copy.count(all.length - off.length, all.length)}
								</p>
							)}
						</div>
						<div className="flex items-center gap-2">
							{off.length > 1 && (
								<ConfirmButton
									label={copy.clearOff(off.length)}
									title={copy.clearOffTitle}
									action={copy.remove}
									onConfirm={() =>
										removeMany.mutateAsync(off.map((alert) => alert.id))
									}
								/>
							)}
							{create}
						</div>
					</div>
					{full && (
						<p className="text-sm text-warning">
							{notificationsCopy.errors['too_many_alerts']}
						</p>
					)}
					{channels.data?.length === 0 && (
						<p className="text-sm text-muted-foreground">
							{copy.nowhere}{' '}
							<Link
								to="/notifications"
								search={{ tab: 'settings' }}
								className="rounded-sm text-foreground underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								{copy.nowhereAction}
							</Link>
						</p>
					)}
					{found.length === 0 ? (
						<p className="py-4 text-sm text-muted-foreground">{copy.noMatch}</p>
					) : (
						<ul className="divide-y border-y">
							{found.slice(0, shown).map((alert) => (
								<AlertRow
									key={alert.id}
									alert={alert}
									now={now}
									onEdit={() => setForm({ alert })}
								/>
							))}
						</ul>
					)}
					{found.length > shown && (
						<Button
							variant="outline"
							size="sm"
							className="self-center"
							onClick={() => setShown((count) => count + PAGE_ROWS)}
						>
							{copy.more}
						</Button>
					)}
				</>
			)}
			{form && <AlertForm alert={form.alert} onDone={() => setForm(undefined)} />}
		</div>
	)
}
