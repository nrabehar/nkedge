import { IconAdjustmentsHorizontal, IconPlus } from '@tabler/icons-react'
import { useEffect, useState } from 'react'

import { useNow } from '$/use-now'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { toast } from '@ui/toast-manager'

import type { AiProvider } from '../api/ai-api'
import { aiCopy } from '../copy'
import { useProviders } from '../hooks/use-ai'
import { AiSettingsDialog } from './ai-settings-dialog'
import { ProviderForm } from './provider-form'
import { ProviderRow } from './provider-row'

const copy = aiCopy.providers
const HIGHLIGHT_MS = 2500

export const ProvidersSection = () => {
	const providers = useProviders()
	const now = useNow(1000)
	const canStoreKeys = useCan('manage_secrets')
	const [form, setForm] = useState<{ provider?: AiProvider }>()
	const [tuning, setTuning] = useState(false)
	const [highlight, setHighlight] = useState<string | null>(null)

	useEffect(() => {
		if (!highlight) return undefined
		const timer = setTimeout(() => setHighlight(null), HIGHLIGHT_MS)
		return () => clearTimeout(timer)
	}, [highlight])

	const list = providers.data ?? []
	return (
		<PageSection
			title={copy.title}
			actions={
				list.length > 0 && (
					<>
						<Button size="sm" variant="outline" onClick={() => setTuning(true)}>
							<IconAdjustmentsHorizontal />
							{aiCopy.settings.open}
						</Button>
						<Button size="sm" onClick={() => setForm({})}>
							<IconPlus />
							{copy.add}
						</Button>
					</>
				)
			}
		>
			{tuning && <AiSettingsDialog providers={list} onClose={() => setTuning(false)} />}
			{form && (
				<ProviderForm
					{...form}
					takenNames={list
						.filter((provider) => provider.id !== form.provider?.id)
						.map((provider) => provider.name)}
					canStoreKeys={canStoreKeys}
					onDone={(result) => {
						setForm(undefined)
						if (!result) return
						setHighlight(result.id)
						const { created, createdUntested, saved, savedUntested } = aiCopy.form
						if (result.answered) toast.success(form.provider ? saved : created)
						else toast.error(form.provider ? savedUntested : createdUntested)
					}}
				/>
			)}
			{providers.isPending && <PageLoading />}
			{providers.data?.length === 0 && (
				<PageNotice
					title={copy.emptyTitle}
					action={
						<Button size="sm" onClick={() => setForm({})}>
							<IconPlus />
							{copy.add}
						</Button>
					}
				>
					{copy.empty}
				</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="divide-y border-y">
					{list.map((provider) => (
						<ProviderRow
							key={provider.id}
							provider={provider}
							now={now}
							highlighted={highlight === provider.id}
							onEdit={() => setForm({ provider })}
						/>
					))}
				</ul>
			)}
			{list.some((provider) => provider.sharedAccount) && (
				<p className="max-w-3xl text-sm text-muted-foreground">{copy.terms}</p>
			)}
		</PageSection>
	)
}
