import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import { useAdminMutation, useSecrets } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { ConfirmButton } from './confirm-button'

export const SecretsTab = () => {
	const copy = useAdminCopy()
	const secrets = useSecrets()
	const [name, setName] = useState('')
	const [value, setValue] = useState('')

	const save = useAdminMutation(
		(args: { name: string; value: string }) => adminApi.saveSecret(args.name, args.value),
		{ success: () => copy.common.saved },
	)
	const remove = useAdminMutation((secret: string) => adminApi.deleteSecret(secret), {
		success: () => copy.common.deleted,
	})

	return (
		<div className="flex flex-col gap-4">
			<form
				className="flex flex-wrap items-end gap-2 rounded-lg border p-3"
				onSubmit={(event) => {
					event.preventDefault()
					save.mutate(
						{ name: name.trim(), value },
						{
							onSuccess: () => {
								setName('')
								setValue('')
							},
						},
					)
				}}
			>
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.secrets.name}
					<Input
						className="w-56"
						value={name}
						autoComplete="off"
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.secrets.value}
					<Input
						className="w-72"
						type="password"
						autoComplete="new-password"
						value={value}
						onChange={(event) => setValue(event.target.value)}
					/>
				</label>
				<Button
					type="submit"
					disabled={name.trim() === '' || value === '' || save.isPending}
				>
					{copy.secrets.save}
				</Button>
				<p className="w-full text-xs text-muted-foreground">{copy.secrets.hint}</p>
			</form>

			{secrets.isPending ? (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			) : (
				<table className="w-full text-sm">
					<thead className="text-left text-xs text-muted-foreground">
						<tr>
							<th className="py-1">{copy.secrets.name}</th>
							<th>{copy.secrets.hintColumn}</th>
							<th>{copy.common.updated}</th>
							<th>
								<span className="sr-only">{copy.common.actions}</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{(secrets.data ?? []).map((secret) => (
							<tr key={secret.name} className="border-t">
								<td className="py-2 font-mono">{secret.name}</td>
								<td className="font-mono text-muted-foreground">{secret.hint}</td>
								<td className="text-muted-foreground">
									{secret.updatedAt.toLocaleString()}
								</td>
								<td className="text-right">
									<ConfirmButton
										label={copy.common.delete}
										onConfirm={() => remove.mutate(secret.name)}
									/>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
			{secrets.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.common.empty}</p>
			)}
		</div>
	)
}
