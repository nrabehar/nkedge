import { useState } from 'react'

import { Button } from '@ui/button'
import { Input, NativeSelect } from '@ui/input'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import {
	ENVIRONMENTS,
	PROVIDERS,
	PROVIDER_FIELDS,
	buildConfig,
	missingFields,
} from '../engine/provider-fields'
import type { Provider } from '../engine/provider-fields'
import { useAdminMutation } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'

const toProvider = (value: string): Provider =>
	PROVIDERS.find((item) => item === value) ?? 'capital'

export const SourceForm = () => {
	const copy = useAdminCopy()
	const [name, setName] = useState('')
	const [provider, setProvider] = useState<Provider>('capital')
	const [environment, setEnvironment] = useState<string>('demo')
	const [values, setValues] = useState<Record<string, string>>({})

	const create = useAdminMutation(adminApi.createSource, { success: () => copy.sources.created })

	const submit = () => {
		if (name.trim() === '' || missingFields(provider, values).length > 0) {
			toast.error(copy.sources.missing)
			return
		}
		create.mutate(
			{ name: name.trim(), provider, environment, config: buildConfig(provider, values) },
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
					<NativeSelect
						value={provider}
						onChange={(event) => {
							setProvider(toProvider(event.target.value))
							setValues({})
						}}
					>
						{PROVIDERS.map((item) => (
							<option key={item} value={item}>
								{item}
							</option>
						))}
					</NativeSelect>
				</label>
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.sources.environment}
					<NativeSelect
						value={environment}
						onChange={(event) => setEnvironment(event.target.value)}
					>
						{ENVIRONMENTS.map((item) => (
							<option key={item} value={item}>
								{item}
							</option>
						))}
					</NativeSelect>
				</label>
				{PROVIDER_FIELDS[provider].map((field) => (
					<label
						key={field.key}
						className="flex flex-col gap-1 text-xs text-muted-foreground"
					>
						{copy.sources.fields[field.key]}
						<Input
							className="w-48"
							autoComplete="off"
							value={values[field.key] ?? ''}
							onChange={(event) =>
								setValues({ ...values, [field.key]: event.target.value })
							}
						/>
					</label>
				))}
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
