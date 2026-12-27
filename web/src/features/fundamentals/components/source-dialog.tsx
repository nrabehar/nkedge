import { useState } from 'react'

import { ConfirmButton } from '@ui/confirm-button'
import { Field } from '@ui/field'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { PageLoading } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import {
	fundamentalsApi,
	type MacroConnector,
	type MacroSource,
	type SourcePatch,
} from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { paceOptions, paceText } from '../engine/pace'
import { useConnectors, useFundamentalsMutation, useSecrets } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.sources
const RECOMMENDED = 'recommended'

type SourceDialogProps = {
	source?: MacroSource | undefined
	takenNames: readonly string[]
	onClose: () => void
}

const SourceForm = ({
	source,
	connector,
	connectors,
	onConnector,
	takenNames,
	onClose,
}: SourceDialogProps & {
	connector: MacroConnector
	connectors: readonly MacroConnector[]
	onConnector: (type: string) => void
}) => {
	const secrets = useSecrets()
	const [name, setName] = useState(source?.name ?? '')
	const [config, setConfig] = useState<Record<string, string>>(source?.config ?? {})
	const [pace, setPace] = useState(source?.pollSeconds ?? null)
	const [submitted, setSubmitted] = useState(false)
	const save = useFundamentalsMutation(
		async (body: Required<Omit<SourcePatch, 'enabled'>>) => {
			if (source) return fundamentalsApi.updateSource(source.id, body)
			const { pollSeconds, ...rest } = body
			const created = await fundamentalsApi.createSource({
				...rest,
				connector: connector.type,
			})
			return pollSeconds === null
				? created
				: fundamentalsApi.updateSource(created.id, { pollSeconds })
		},
		source ? copy.saved : copy.added,
	)
	const remove = useFundamentalsMutation(fundamentalsApi.removeSource, copy.removed)
	const trimmed = name.trim()
	const nameError =
		trimmed === ''
			? copy.nameRequired
			: takenNames.includes(trimmed)
				? copy.nameTaken
				: undefined
	const isMissing = (key: string) => (config[key] ?? '').trim() === ''
	const incomplete = connector.fields.some((field) => field.required && isMissing(field.key))
	const set = (key: string, value: string) =>
		setConfig((current) => ({ ...current, [key]: value }))

	const submit = () => {
		setSubmitted(true)
		if (nameError || incomplete) return
		const filled = Object.fromEntries(
			connector.fields
				.map(({ key }) => [key, (config[key] ?? '').trim()])
				.filter(([, value]) => value !== ''),
		)
		save.mutate({ name: trimmed, config: filled, pollSeconds: pace }, { onSuccess: onClose })
	}

	return (
		<FormDialog
			title={source ? copy.editTitle(source.name) : copy.addTitle}
			description={source ? copy.editDescription : copy.addDescription}
			submitLabel={source ? copy.save : copy.add}
			pending={save.isPending || remove.isPending}
			onClose={onClose}
			onSubmit={submit}
		>
			{!source && (
				<Field label={copy.connector} hint={connector.site}>
					{(control) => (
						<Select {...control} value={connector.type} onValueChange={onConnector}>
							{connectors.map((item) => (
								<option key={item.type} value={item.type}>
									{item.label}
								</option>
							))}
						</Select>
					)}
				</Field>
			)}
			<Field label={copy.name} error={submitted ? nameError : undefined}>
				{(control) => (
					<Input
						{...control}
						value={name}
						maxLength={100}
						autoComplete="off"
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>
			<Field label={copy.pace} hint={copy.paceHint}>
				{(control) => (
					<Select
						{...control}
						value={pace === null ? RECOMMENDED : String(pace)}
						onValueChange={(next) =>
							setPace(next === RECOMMENDED ? null : Number(next))
						}
					>
						<option value={RECOMMENDED}>
							{copy.paceRecommended(paceText(connector.pollSeconds))}
						</option>
						{paceOptions(connector.pollSeconds, pace)
							.filter(
								(seconds) => seconds !== connector.pollSeconds || seconds === pace,
							)
							.map((seconds) => (
								<option key={seconds} value={String(seconds)}>
									{paceText(seconds)}
								</option>
							))}
					</Select>
				)}
			</Field>
			{connector.fields.map((field) => {
				const value = config[field.key] ?? ''
				const error =
					submitted && field.required && isMissing(field.key) ? copy.required : undefined
				if (!field.secret)
					return (
						<Field key={field.key} label={field.label} error={error}>
							{(control) => (
								<Input
									{...control}
									value={value}
									placeholder={field.default}
									autoComplete="off"
									onChange={(event) => set(field.key, event.target.value)}
								/>
							)}
						</Field>
					)
				const references = [
					...new Set([
						...(value === '' ? [] : [value]),
						...(secrets.data ?? []).map((secret) => `{{secret:${secret.name}}}`),
					]),
				]
				return (
					<Field key={field.key} label={field.label} hint={copy.secretHint} error={error}>
						{(control) => (
							<Select
								{...control}
								className="w-full"
								value={value}
								placeholder={copy.pickSecret}
								disabled={references.length === 0}
								onValueChange={(next) => set(field.key, next)}
							>
								{references.map((reference) => (
									<option key={reference} value={reference}>
										{reference.replace(/^\{\{secret:|\}\}$/g, '')}
									</option>
								))}
							</Select>
						)}
					</Field>
				)
			})}
			{source && (
				<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
					<p className="max-w-sm text-sm text-muted-foreground">{copy.removeHint}</p>
					<ConfirmButton
						label={copy.remove}
						title={copy.removeTitle(source.name)}
						question={copy.removeQuestion}
						onConfirm={() => remove.mutate(source.id, { onSuccess: onClose })}
					/>
				</div>
			)}
		</FormDialog>
	)
}

export const SourceDialog = (props: SourceDialogProps) => {
	const { source, onClose } = props
	const connectors = useConnectors()
	const [picked, setPicked] = useState<string>()
	const list = (connectors.data ?? []).toSorted((a, b) => a.label.localeCompare(b.label))
	const connector = source
		? list.find((item) => item.type === source.connector)
		: (list.find((item) => item.type === picked) ?? list[0])
	if (connector)
		return (
			<SourceForm
				key={source ? source.id : 'new'}
				{...props}
				connector={connector}
				connectors={list}
				onConnector={setPicked}
			/>
		)
	return (
		<DetailDialog
			title={source ? copy.editTitle(source.name) : copy.addTitle}
			onClose={onClose}
		>
			{connectors.isPending ? (
				<PageLoading />
			) : (
				<Status level="critical">{fundamentalsCopy.genericError}</Status>
			)}
		</DetailDialog>
	)
}
