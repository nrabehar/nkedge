import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { apiErrorCode } from '$api/api-error'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Status } from '@ui/status'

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
	const canOpenLibrary = useCan('manage_library')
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

	const all = strategies.data ?? []
	const runnable = all.filter((item) => item.runnable)
	const canCreate = runnable.length > 0
	const add = (
		<Button size="sm" onClick={() => setEditing({ kind: 'new' })}>
			<IconPlus aria-hidden="true" />
			{copy.add}
		</Button>
	)
	const library = canOpenLibrary && (
		<Button asChild size="sm">
			<Link to="/admin/library">{copy.noStrategy.action}</Link>
		</Button>
	)

	return (
		<section aria-label={copy.title} className="flex flex-col gap-4">
			{editing.kind !== 'closed' && (
				<ModelForm
					key={editing.kind === 'edit' ? editing.model.id : 'new'}
					strategies={all}
					model={editing.kind === 'edit' ? editing.model : undefined}
					onDone={close}
				/>
			)}
			{(models.isPending || strategies.isPending) && <PageLoading />}
			{models.isError && <Status level="critical">{copy.failed}</Status>}
			{models.isSuccess && list.length > 0 && canCreate && (
				<div className="flex justify-end">{add}</div>
			)}
			{models.isSuccess && list.length === 0 && strategies.isSuccess && (
				<>
					{canCreate && (
						<PageNotice title={copy.none.title} action={add}>
							{copy.none.text}
						</PageNotice>
					)}
					{all.length === 0 && (
						<PageNotice title={copy.noStrategy.title} action={library}>
							{copy.noStrategy.text}
						</PageNotice>
					)}
					{all.length > 0 && !canCreate && (
						<PageNotice title={copy.notRunnable.title} action={library}>
							{copy.notRunnable.text}
							{all.map((item) => (
								<span key={item.id} className="mt-2 block">
									<span className="font-medium text-foreground">{item.name}</span>
									{item.problem && `: ${item.problem}`}
								</span>
							))}
						</PageNotice>
					)}
				</>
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
		</section>
	)
}
