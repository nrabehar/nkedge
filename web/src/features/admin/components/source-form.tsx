import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { buildConfig, missingFields } from '../engine/provider-fields'
import { useAdminMutation, useProviders, useSecrets } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { ProviderLogo } from '@ui/provider-logo'

const CUSTOM = '__custom__'

export const SourceForm = () => {
	const copy = useAdminCopy()
	const providers = useProviders()
	const secrets = useSecrets()
	const [name, setName] = useState('')
	const [type, setType] = useState('')
	const [values, setValues] = useState<Record<string, string>>({})
	const [customFields, setCustomFields] = useState<ReadonlySet<string>>(new Set())

	const create = useAdminMutation(adminApi.createSource, { success: () => copy.sources.created })

	const list = providers.data ?? []
	const provider = list.find((item) => item.type === type) ?? list[0]

	if (!provider) return null

	const submit = () => {
		if (name.trim() === '' || missingFields(provider.fields, values).length > 0) {
			toast.error(copy.sources.missing)
			return
		}
		create.mutate(
			{
				name: name.trim(),
				provider: provider.type,
				config: buildConfig(provider.fields, values),
			},
			{
				onSuccess: () => {
					setName('')
					setValues({})
					setCustomFields(new Set())
				},
			},
		)
	}

	return (
		<form
			className="flex flex-col gap-3 rounded-lg border p-3"
			onSubmit={(event) => {
				event.preventDefault()
				submit()
			}}
		>
			<h2 className="text-sm font-semibold">{copy.sources.add}</h2>
			<div className="flex flex-wrap gap-2">
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.sources.name}
					<Input
						className="w-48"
						value={name}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.sources.provider}
					<Select
						value={provider.type}
						onValueChange={(next) => {
							setType(next)
							setValues({})
							setCustomFields(new Set())
						}}
					>
						{list.map((item) => (
							<option key={item.type} value={item.type}>
								<span className="flex items-center gap-2">
									<ProviderLogo label={item.label} logo={item.logo} />
									{item.label}
								</span>
							</option>
						))}
					</Select>
				</label>
				{provider.fields.map((field) => {
					const set = (value: string) => setValues({ ...values, [field.key]: value })
					const names = (secrets.data ?? []).map((secret) => secret.name)
					const choices = field.secret ? names : (field.suggestions ?? [])
					const current = values[field.key] ?? field.default ?? ''
					const custom =
						!field.secret &&
						choices.length > 0 &&
						(customFields.has(field.key) ||
							(current !== '' && !choices.includes(current)))
					const label = field.secret
						? `${field.label} ${copy.sources.secretSuffix}`
						: field.label
					return (
						<div
							key={field.key}
							className="flex flex-col gap-1 text-xs text-muted-foreground"
						>
							<label htmlFor={`field-${field.key}`}>{label}</label>
							{choices.length === 0 && !field.secret ? (
								<Input
									id={`field-${field.key}`}
									className="w-48"
									autoComplete="off"
									placeholder={field.default}
									value={values[field.key] ?? ''}
									onChange={(event) => set(event.target.value)}
								/>
							) : (
								<>
									<Select
										id={`field-${field.key}`}
										className="w-48"
										value={custom ? CUSTOM : current}
										placeholder={copy.sources.pickSecret}
										onValueChange={(next) => {
											if (next === CUSTOM) {
												setCustomFields(
													new Set(customFields).add(field.key),
												)
												set('')
												return
											}
											const rest = new Set(customFields)
											rest.delete(field.key)
											setCustomFields(rest)
											set(next)
										}}
									>
										{choices.map((choice) => (
											<option key={choice} value={choice}>
												{choice}
											</option>
										))}
										{!field.secret && (
											<option value={CUSTOM}>{copy.sources.custom}</option>
										)}
									</Select>
									{custom && (
										<Input
											className="w-48"
											autoComplete="off"
											aria-label={label}
											value={values[field.key] ?? ''}
											onChange={(event) => set(event.target.value)}
										/>
									)}
								</>
							)}
						</div>
					)
				})}
			</div>
			<p className="text-xs text-muted-foreground">{copy.sources.secretHint}</p>
			<div>
				<Button type="submit" disabled={create.isPending}>
					{copy.sources.create}
				</Button>
			</div>
		</form>
	)
}
