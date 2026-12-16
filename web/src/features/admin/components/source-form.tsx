import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import { buildConfig, missingFields } from '../engine/provider-fields'
import { useAdminMutation, useProviders, useSecrets } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { ProviderLogo } from './provider-logo'

export const SourceForm = () => {
	const copy = useAdminCopy()
	const providers = useProviders()
	const secrets = useSecrets()
	const [name, setName] = useState('')
	const [type, setType] = useState('')
	const [values, setValues] = useState<Record<string, string>>({})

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
					const listId = `${provider.type}-${field.key}-options`
					const options = field.secret
						? (secrets.data ?? []).map((secret) => secret.name)
						: (field.suggestions ?? [])
					return (
						<label
							key={field.key}
							className="flex flex-col gap-1 text-xs text-muted-foreground"
						>
							{field.secret
								? `${field.label} ${copy.sources.secretSuffix}`
								: field.label}
							<Input
								className="w-48"
								autoComplete="off"
								list={options.length > 0 ? listId : undefined}
								placeholder={field.default}
								value={values[field.key] ?? ''}
								onChange={(event) =>
									setValues({ ...values, [field.key]: event.target.value })
								}
							/>
							<datalist id={listId}>
								{options.map((option) => (
									<option key={option} value={option} aria-label={option} />
								))}
							</datalist>
						</label>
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
