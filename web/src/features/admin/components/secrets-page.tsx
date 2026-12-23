import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import { formatAge, formatMoment } from '../engine/collection'
import { secretUsers } from '../engine/setup'
import { useAdminMutation, useSecrets, useSources } from '../hooks/use-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'
import { ConfirmButton } from './confirm-button'

export const SecretsPage = () => {
	const secrets = useSecrets()
	const sources = useSources()
	const [open, setOpen] = useState(false)
	const [name, setName] = useState('')
	const [value, setValue] = useState('')
	const [now] = useState(() => Date.now())
	const nameRef = useRef<HTMLInputElement>(null)
	const valueRef = useRef<HTMLInputElement>(null)
	const users = secretUsers(sources.data ?? [])

	const save = useAdminMutation(
		(args: { name: string; value: string }) => adminApi.saveSecret(args.name, args.value),
		{ success: () => copy.common.saved },
	)
	const remove = useAdminMutation((secret: string) => adminApi.deleteSecret(secret), {
		success: () => copy.common.deleted,
	})
	const list = (secrets.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))
	const replacing = list.some((secret) => secret.name === name.trim())
	const unused = list.filter((secret) => (users.get(secret.name) ?? []).length === 0).length

	const close = () => {
		setOpen(false)
		setName('')
		setValue('')
	}

	return (
		<>
			<AdminHeader
				title={copy.secrets.title}
				description={copy.secrets.description}
				meta={
					secrets.data && (
						<>
							<span>
								{count(
									list.length,
									copy.secrets.stored.one,
									copy.secrets.stored.many,
								)}
							</span>
							{unused > 0 && (
								<span className="text-warning">
									{fill(copy.secrets.unusedCount, { count: unused })}
								</span>
							)}
						</>
					)
				}
				actions={
					!open && (
						<Button
							size="sm"
							onClick={() => {
								setOpen(true)
								requestAnimationFrame(() => nameRef.current?.focus())
							}}
						>
							<IconPlus aria-hidden="true" />
							{copy.secrets.add}
						</Button>
					)
				}
			/>

			{open && (
				<form
					aria-labelledby="secret-form"
					className="flex flex-col gap-4 rounded-lg border p-4"
					onSubmit={(event) => {
						event.preventDefault()
						save.mutate({ name: name.trim(), value }, { onSuccess: close })
					}}
				>
					<h2 id="secret-form" className="text-sm font-medium">
						{replacing ? fill(copy.secrets.replaceOne, { name }) : copy.secrets.add}
					</h2>
					<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
						<label className="flex flex-col gap-1.5 text-sm">
							{copy.secrets.name}
							<Input
								ref={nameRef}
								value={name}
								autoComplete="off"
								spellCheck={false}
								className="font-mono"
								onChange={(event) => setName(event.target.value)}
							/>
						</label>
						<label className="flex flex-col gap-1.5 text-sm">
							{copy.secrets.value}
							<Input
								ref={valueRef}
								type="password"
								autoComplete="new-password"
								value={value}
								aria-describedby="secret-hint"
								onChange={(event) => setValue(event.target.value)}
							/>
						</label>
					</div>
					<p id="secret-hint" className="text-sm text-muted-foreground">
						{copy.secrets.hint}
					</p>
					<div className="flex gap-2">
						<Button
							type="submit"
							size="sm"
							disabled={name.trim() === '' || value === '' || save.isPending}
						>
							{replacing ? copy.secrets.replace : copy.secrets.save}
						</Button>
						<Button type="button" size="sm" variant="ghost" onClick={close}>
							{copy.common.cancel}
						</Button>
					</div>
				</form>
			)}

			{secrets.isPending && <AdminLoading />}
			{secrets.data?.length === 0 && !open && <AdminNotice>{copy.secrets.empty}</AdminNotice>}

			{list.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[40rem] border-b text-sm">
						<caption className="sr-only">{copy.secrets.title}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.name}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.endsWith}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.usedBy}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.common.updated}
								</th>
								<th scope="col" className="pb-2">
									<span className="sr-only">{copy.common.actions}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{list.map((secret) => {
								const usedBy = users.get(secret.name) ?? []
								return (
									<tr key={secret.name} className="border-t">
										<th
											scope="row"
											className="py-3 pr-6 text-left font-mono font-medium"
										>
											{secret.name}
										</th>
										<td className="py-3 pr-6 font-mono text-muted-foreground">
											{secret.hint}
										</td>
										<td className="py-3 pr-6">
											{usedBy.length === 0 ? (
												<span className="text-warning">
													{copy.secrets.unused}
												</span>
											) : (
												<span className="flex flex-wrap gap-x-3 gap-y-1">
													{usedBy.map((source) => (
														<Link
															key={source.id}
															to="/admin/sources/$sourceId"
															params={{ sourceId: source.id }}
															className="rounded-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
														>
															{source.name}
														</Link>
													))}
												</span>
											)}
										</td>
										<td className="py-3 pr-6 whitespace-nowrap text-muted-foreground">
											<time
												dateTime={secret.updatedAt.toISOString()}
												title={formatMoment(secret.updatedAt)}
											>
												{formatAge(secret.updatedAt, now)}
											</time>
										</td>
										<td className="py-2 text-right whitespace-nowrap">
											<Button
												variant="ghost"
												size="sm"
												aria-label={fill(copy.secrets.replaceOne, {
													name: secret.name,
												})}
												onClick={() => {
													setOpen(true)
													setName(secret.name)
													setValue('')
													requestAnimationFrame(() =>
														valueRef.current?.focus(),
													)
												}}
											>
												{copy.secrets.replace}
											</Button>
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
			)}
		</>
	)
}
