import { IconLoader2 } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import { cn } from '$/cn'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { ProviderLogo } from '@ui/provider-logo'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import type { AdminSource } from '../api/admin-api'
import {
	buildConfig,
	freshSecretName,
	missingFields,
	secretNameOf,
	valuesOf,
	type ProviderField,
} from '../engine/provider-fields'
import { useAdminMutation, useProviders, useSecrets, useSources } from '../hooks/use-admin'
import { adminCopy } from '../copy'

const copy = adminCopy.sources
const CUSTOM = '__custom__'

const FieldAction = ({ children, onClick }: { children: string; onClick: () => void }) => (
	<button
		type="button"
		className="rounded-sm text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
		onClick={onClick}
	>
		{children}
	</button>
)

const toggled = (set: ReadonlySet<string>, key: string, on: boolean): ReadonlySet<string> => {
	const next = new Set(set)
	if (on) next.add(key)
	else next.delete(key)
	return next
}

type SourceFormProps = {
	editing?: { source: AdminSource; fields: readonly ProviderField[] }
	onSaved: (source: AdminSource) => void
}

export const SourceForm = ({ editing, onSaved }: SourceFormProps) => {
	const form = useRef<HTMLFormElement>(null)
	const stored = useRef(new Map<string, { name: string; value: string }>())
	const providers = useProviders()
	const secrets = useSecrets()
	const sources = useSources()
	const canStore = useCan('manage_secrets')
	const [name, setName] = useState(editing?.source.name ?? '')
	const [type, setType] = useState(editing?.source.provider ?? '')
	const [values, setValues] = useState<Record<string, string>>(() =>
		editing ? valuesOf(editing.fields, editing.source.config) : {},
	)
	const [custom, setCustom] = useState<ReadonlySet<string>>(new Set())
	const [saved, setSaved] = useState<ReadonlySet<string>>(
		() => new Set(editing?.fields.filter((field) => field.secret).map((field) => field.key)),
	)
	const [submitted, setSubmitted] = useState(false)

	const list = providers.data ?? []
	const provider = list.find((item) => item.type === type) ?? list[0]
	const secretNames = [
		...new Set([
			...(editing?.fields ?? []).flatMap(
				(field) => secretNameOf(editing?.source.config[field.key]) ?? [],
			),
			...(secrets.data ?? []).map((secret) => secret.name),
		]),
	]

	const create = useAdminMutation(async () => {
		if (!provider) throw new Error('no provider')
		const resolved = { ...values }
		const taken = new Set(secretNames)
		for (const field of provider.fields) {
			const value = (values[field.key] ?? '').trim()
			if (!field.secret || value === '' || !canStore || saved.has(field.key)) continue
			const previous = stored.current.get(field.key)
			const secret = previous?.name ?? freshSecretName(name, field.key, taken)
			if (previous?.value !== value) await adminApi.saveSecret(secret, value)
			stored.current.set(field.key, { name: secret, value })
			resolved[field.key] = secret
		}
		const body = { name: name.trim(), config: buildConfig(provider.fields, resolved) }
		const source = editing
			? await adminApi.updateSource(editing.source.id, body)
			: await adminApi.createSource({ ...body, provider: provider.type })
		const test = await adminApi.testSource(source.id).catch(() => undefined)
		return { source, test }
	})

	if (!provider) return null

	const missing = missingFields(provider.fields, values)
	const nameError =
		name.trim() === ''
			? adminCopy.library.invalidName
			: (sources.data ?? []).some(
						(item) => item.name === name.trim() && item.id !== editing?.source.id,
				  )
				? copy.nameTaken
				: undefined

	const submit = () => {
		setSubmitted(true)
		if (nameError || missing.length > 0) {
			requestAnimationFrame(() =>
				form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
			)
			return
		}
		create.mutate(undefined, {
			onSuccess: ({ source, test }) => {
				if (test?.ok) toast.success(editing ? copy.savedOk : copy.created)
				else toast.error(editing ? copy.savedUntested : copy.createdUntested, test?.message)
				onSaved(source)
			},
		})
	}

	return (
		<form
			ref={form}
			noValidate
			className="flex max-w-2xl flex-col gap-8"
			onSubmit={(event) => {
				event.preventDefault()
				if (!create.isPending) submit()
			}}
		>
			{!editing && (
				<fieldset>
					<legend className="mb-2 text-sm font-medium">{copy.provider}</legend>
					<div className="grid gap-2 sm:grid-cols-2">
						{list.map((item) => (
							<label
								key={item.type}
								className={cn(
									'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring',
									item.type === provider.type
										? 'border-foreground/60 bg-accent font-medium'
										: 'text-muted-foreground hover:text-foreground',
								)}
							>
								<input
									type="radio"
									name="provider"
									className="sr-only"
									checked={item.type === provider.type}
									onChange={() => {
										setType(item.type)
										setValues({})
										setCustom(new Set())
										setSaved(new Set())
										setSubmitted(false)
										stored.current.clear()
									}}
								/>
								<ProviderLogo
									label={item.label}
									logo={item.logo}
									className="size-6"
								/>
								{item.label}
							</label>
						))}
					</div>
				</fieldset>
			)}

			<Field label={copy.name} hint={copy.nameHint} error={submitted ? nameError : undefined}>
				{(control) => (
					<Input
						{...control}
						value={name}
						autoComplete="off"
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>

			{provider.fields.map((field) => {
				const set = (value: string) =>
					setValues((current) => ({ ...current, [field.key]: value }))
				const error = submitted && missing.includes(field.key) ? copy.required : undefined
				const current = values[field.key] ?? ''

				if (field.secret) {
					const picking = !canStore || saved.has(field.key)
					const swap = (on: boolean) => {
						setSaved((before) => toggled(before, field.key, on))
						set('')
					}
					return (
						<Field
							key={`${provider.type}.${field.key}`}
							label={field.label}
							error={error}
							hint={
								picking
									? secretNames.length === 0
										? copy.noSecrets
										: undefined
									: copy.storedAs
							}
							action={
								canStore && (picking || secretNames.length > 0) ? (
									<FieldAction onClick={() => swap(!picking)}>
										{picking ? copy.pasteInstead : copy.useSaved}
									</FieldAction>
								) : undefined
							}
						>
							{(control) =>
								picking ? (
									<Select
										{...control}
										className="w-full"
										value={current}
										placeholder={copy.pickSecret}
										disabled={secretNames.length === 0}
										onValueChange={set}
									>
										{secretNames.map((secret) => (
											<option key={secret} value={secret}>
												{secret}
											</option>
										))}
									</Select>
								) : (
									<Input
										{...control}
										type="password"
										autoComplete="new-password"
										spellCheck={false}
										className="font-mono"
										value={current}
										onChange={(event) => set(event.target.value)}
									/>
								)
							}
						</Field>
					)
				}

				const choices = field.suggestions ?? []
				const shown = current || field.default || ''
				const free =
					choices.length === 0 ||
					custom.has(field.key) ||
					(shown !== '' && !choices.includes(shown))
				return (
					<Field
						key={`${provider.type}.${field.key}`}
						label={field.label}
						error={error}
						action={
							free && choices.length > 0 ? (
								<FieldAction
									onClick={() => {
										setCustom((before) => toggled(before, field.key, false))
										set('')
									}}
								>
									{adminCopy.common.cancel}
								</FieldAction>
							) : undefined
						}
					>
						{(control) =>
							free ? (
								<Input
									{...control}
									autoComplete="off"
									placeholder={field.default}
									value={current}
									onChange={(event) => set(event.target.value)}
								/>
							) : (
								<Select
									{...control}
									className="w-full"
									value={shown}
									onValueChange={(next) => {
										if (next !== CUSTOM) {
											set(next)
											return
										}
										setCustom((before) => toggled(before, field.key, true))
										set('')
									}}
								>
									{choices.map((choice) => (
										<option key={choice} value={choice}>
											{choice}
										</option>
									))}
									<option value={CUSTOM}>{copy.custom}</option>
								</Select>
							)
						}
					</Field>
				)
			})}

			<div>
				<Button type="submit" disabled={create.isPending}>
					{create.isPending && (
						<IconLoader2
							aria-hidden="true"
							className="animate-spin motion-reduce:animate-none"
						/>
					)}
					{create.isPending
						? editing
							? copy.saving
							: copy.creating
						: editing
							? copy.save
							: copy.create}
				</Button>
			</div>
		</form>
	)
}
