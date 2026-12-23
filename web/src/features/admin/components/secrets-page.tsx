import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import { secretUsers } from '../engine/setup'
import { useAdminMutation, useSecrets, useSources } from '../hooks/use-admin'
import { adminCopy as copy } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice, AdminPanel } from './admin-header'
import { ConfirmButton } from './confirm-button'

export const SecretsPage = () => {
	const secrets = useSecrets()
	const sources = useSources()
	const [name, setName] = useState('')
	const [value, setValue] = useState('')
	const users = secretUsers(sources.data ?? [])

	const save = useAdminMutation(
		(args: { name: string; value: string }) => adminApi.saveSecret(args.name, args.value),
		{ success: () => copy.common.saved },
	)
	const remove = useAdminMutation((secret: string) => adminApi.deleteSecret(secret), {
		success: () => copy.common.deleted,
	})
	const list = (secrets.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))

	return (
		<>
			<AdminHeader title={copy.secrets.title} description={copy.secrets.description} />
			<form
				className="flex flex-col gap-3 rounded-lg border bg-card p-4"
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
				<h2 className="text-sm font-semibold">{copy.secrets.add}</h2>
				<div className="grid items-end gap-3 sm:grid-cols-[1fr_1.5fr_auto]">
					<label className="flex flex-col gap-1 text-xs text-muted-foreground">
						{copy.secrets.name}
						<Input
							value={name}
							autoComplete="off"
							spellCheck={false}
							className="font-mono"
							onChange={(event) => setName(event.target.value)}
						/>
					</label>
					<label className="flex flex-col gap-1 text-xs text-muted-foreground">
						{copy.secrets.value}
						<Input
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
				</div>
				<p className="text-xs text-muted-foreground">{copy.secrets.hint}</p>
			</form>

			{secrets.isPending && <AdminLoading />}
			{secrets.data?.length === 0 && <AdminNotice>{copy.secrets.empty}</AdminNotice>}
			{list.length > 0 && (
				<AdminPanel>
					<div className="overflow-x-auto">
						<table className="w-full text-sm">
							<thead className="border-b text-left text-xs text-muted-foreground">
								<tr>
									<th className="px-4 py-2 font-medium">{copy.secrets.name}</th>
									<th className="px-4 py-2 font-medium">
										{copy.secrets.hintColumn}
									</th>
									<th className="px-4 py-2 font-medium">{copy.secrets.usedBy}</th>
									<th className="px-4 py-2 font-medium">{copy.common.updated}</th>
									<th className="relative px-4 py-2">
										<span className="sr-only">{copy.common.actions}</span>
									</th>
								</tr>
							</thead>
							<tbody className="divide-y">
								{list.map((secret) => {
									const usedBy = users.get(secret.name) ?? []
									return (
										<tr key={secret.name} className="hover:bg-muted/30">
											<td className="px-4 py-2 font-mono">{secret.name}</td>
											<td className="px-4 py-2 font-mono text-muted-foreground">
												{secret.hint}
											</td>
											<td className="px-4 py-2">
												{usedBy.length === 0 ? (
													<span className="text-xs text-muted-foreground">
														{copy.secrets.unused}
													</span>
												) : (
													<span className="flex flex-wrap gap-1">
														{usedBy.map((source) => (
															<Link
																key={source.id}
																to="/admin/sources/$sourceId"
																params={{ sourceId: source.id }}
																className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
															>
																{source.name}
															</Link>
														))}
													</span>
												)}
											</td>
											<td className="px-4 py-2 text-xs whitespace-nowrap text-muted-foreground">
												{secret.updatedAt.toLocaleString()}
											</td>
											<td className="px-4 py-2 text-right">
												<ConfirmButton
													compact
													label={`${copy.common.delete} ${secret.name}`}
													onConfirm={() => remove.mutate(secret.name)}
												/>
											</td>
										</tr>
									)
								})}
							</tbody>
						</table>
					</div>
				</AdminPanel>
			)}
		</>
	)
}
