import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { apiErrorCode } from '$api/api-error'
import { Button } from '@ui/button'
import { PageLoading, PageNotice, PageSection } from '@ui/page-layout'

import { signalsApi, type Model } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { useModels, useSignalsMutation, useStrategies } from '../hooks/use-signals'
import { ModelForm } from './model-form'
import { ModelRow } from './model-row'

type Editing = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; model: Model }

const hasSignals = (error: unknown): boolean => apiErrorCode(error) === 'model_has_signals'

export const ModelsSection = () => {
	const copy = signalsCopy.models
	const models = useModels()
	const strategies = useStrategies()
	const [editing, setEditing] = useState<Editing>({ kind: 'closed' })
	const [blocked, setBlocked] = useState<string>()

	const toggle = useSignalsMutation((args: { id: string; enabled: boolean }) =>
		signalsApi.updateModel(args.id, { enabled: args.enabled }),
	)
	const remove = useSignalsMutation((id: string) => signalsApi.deleteModel(id), {
		success: copy.deleted,
		onError: hasSignals,
	})
	const list = (models.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))
	const close = () => setEditing({ kind: 'closed' })

	return (
		<PageSection
			title={copy.title}
			actions={
				editing.kind === 'closed' && (
					<Button size="sm" onClick={() => setEditing({ kind: 'new' })}>
						<IconPlus aria-hidden="true" />
						{copy.add}
					</Button>
				)
			}
		>
			{editing.kind !== 'closed' && (
				<ModelForm
					key={editing.kind === 'edit' ? editing.model.id : 'new'}
					strategies={strategies.data ?? []}
					model={editing.kind === 'edit' ? editing.model : undefined}
					onDone={close}
				/>
			)}
			{models.isPending && <PageLoading />}
			{models.isSuccess && list.length === 0 && editing.kind === 'closed' && (
				<PageNotice>{copy.empty}</PageNotice>
			)}
			{list.length > 0 && (
				<ul aria-label={copy.caption} className="divide-y border-y">
					{list.map((model) => (
						<ModelRow
							key={model.id}
							model={model}
							blocked={blocked === model.id}
							onEdit={() => setEditing({ kind: 'edit', model })}
							onToggle={(enabled) => toggle.mutate({ id: model.id, enabled })}
							onDelete={() =>
								remove.mutate(model.id, {
									onError: (error) => {
										if (hasSignals(error)) setBlocked(model.id)
									},
								})
							}
						/>
					))}
				</ul>
			)}
		</PageSection>
	)
}
