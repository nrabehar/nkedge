import { IconBrandAndroid, IconBrandApple, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { AdminHeader, AdminLoading, AdminNotice } from '#/admin/components/admin-header'
import { ConfirmButton } from '#/admin/components/confirm-button'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import {
	accessApi,
	type ClientInput,
	type ClientPlatform,
	type NativeClient,
} from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'

const PLATFORMS: ClientPlatform[] = ['ios', 'android']
const lines = (value: string): string[] =>
	value
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean)

const AppForm = ({
	client,
	pending,
	onSubmit,
	onCancel,
}: {
	client?: NativeClient
	pending: boolean
	onSubmit: (input: ClientInput) => void
	onCancel: () => void
}) => {
	const [clientId, setClientId] = useState(client?.clientId ?? '')
	const [name, setName] = useState(client?.name ?? '')
	const [platform, setPlatform] = useState<ClientPlatform>(client?.platform ?? 'ios')
	const [appId, setAppId] = useState(client?.appId ?? '')
	const [redirects, setRedirects] = useState(client?.redirectUris.join('\n') ?? '')
	const [certificates, setCertificates] = useState(client?.certificateHashes.join('\n') ?? '')

	return (
		<form
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				onSubmit({
					clientId: clientId.trim(),
					name: name.trim(),
					platform,
					appId: appId.trim(),
					redirectUris: lines(redirects),
					certificateHashes: platform === 'android' ? lines(certificates) : [],
					enabled: client?.enabled ?? true,
				})
			}}
		>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.common.name}
					<Input
						value={name}
						maxLength={80}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.apps.clientId}
					<Input
						value={clientId}
						className="font-mono"
						onChange={(event) => setClientId(event.target.value)}
					/>
				</label>
				<div className="flex flex-col gap-1.5 text-sm">
					{copy.apps.platform}
					<Select
						aria-label={copy.apps.platform}
						value={platform}
						onValueChange={(value) => {
							const next = PLATFORMS.find((item) => item === value)
							if (next) setPlatform(next)
						}}
					>
						{PLATFORMS.map((item) => (
							<option key={item} value={item}>
								{copy.apps.platforms[item]}
							</option>
						))}
					</Select>
				</div>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.apps.appId}
					<Input
						value={appId}
						className="font-mono"
						onChange={(event) => setAppId(event.target.value)}
					/>
					<span className="text-xs text-muted-foreground">{copy.apps.appIdHint}</span>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.apps.redirects}
					<textarea
						value={redirects}
						rows={3}
						className="rounded-lg border bg-transparent px-2.5 py-1.5 font-mono text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						onChange={(event) => setRedirects(event.target.value)}
					/>
					<span className="text-xs text-muted-foreground">{copy.apps.redirectsHint}</span>
				</label>
				{platform === 'android' && (
					<label className="flex flex-col gap-1.5 text-sm">
						{copy.apps.certificates}
						<textarea
							value={certificates}
							rows={3}
							className="rounded-lg border bg-transparent px-2.5 py-1.5 font-mono text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
							onChange={(event) => setCertificates(event.target.value)}
						/>
						<span className="text-xs text-muted-foreground">
							{copy.apps.certificatesHint}
						</span>
					</label>
				)}
			</div>
			<div className="flex gap-2">
				<Button
					type="submit"
					size="sm"
					disabled={
						pending ||
						!name.trim() ||
						!clientId.trim() ||
						!appId.trim() ||
						lines(redirects).length === 0
					}
				>
					{client ? copy.common.save : copy.common.create}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onCancel}>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}

export const AppsPage = () => {
	const clients = useAccessQuery(['clients'], accessApi.clients)
	const [adding, setAdding] = useState(false)
	const [editing, setEditing] = useState<string | null>(null)
	const create = useAccessMutation(accessApi.createClient, () => copy.common.created)
	const update = useAccessMutation(
		(args: { id: string; body: Partial<ClientInput> }) =>
			accessApi.updateClient(args.id, args.body),
		() => copy.common.saved,
	)
	const remove = useAccessMutation(
		(id: string) => accessApi.removeClient(id),
		() => copy.common.deleted,
	)
	const list = clients.data ?? []

	return (
		<>
			<AdminHeader
				title={copy.apps.title}
				description={copy.apps.description}
				actions={
					!adding && (
						<Button size="sm" onClick={() => setAdding(true)}>
							<IconPlus aria-hidden="true" />
							{copy.apps.add}
						</Button>
					)
				}
			/>
			{adding && (
				<AppForm
					pending={create.isPending}
					onCancel={() => setAdding(false)}
					onSubmit={(input) =>
						create.mutate(input, { onSuccess: () => setAdding(false) })
					}
				/>
			)}
			{clients.isPending && <AdminLoading />}
			{clients.data && list.length === 0 && !adding && (
				<AdminNotice>{copy.apps.empty}</AdminNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col gap-3">
					{list.map((client) => {
						const Icon = client.platform === 'ios' ? IconBrandApple : IconBrandAndroid
						return editing === client.id ? (
							<li key={client.id}>
								<AppForm
									client={client}
									pending={update.isPending}
									onCancel={() => setEditing(null)}
									onSubmit={(body) =>
										update.mutate(
											{ id: client.id, body },
											{ onSuccess: () => setEditing(null) },
										)
									}
								/>
							</li>
						) : (
							<li
								key={client.id}
								className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm"
							>
								<span className="flex min-w-0 flex-col gap-0.5">
									<span className="flex items-center gap-2 font-medium">
										<Icon aria-hidden="true" className="size-4" />
										{client.name}
										{!client.enabled && (
											<span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-normal text-muted-foreground">
												{copy.common.disabled}
											</span>
										)}
									</span>
									<span className="font-mono text-xs text-muted-foreground">
										{client.clientId} · {client.appId}
									</span>
								</span>
								<span className="flex items-center gap-1">
									<Button
										size="sm"
										variant="ghost"
										onClick={() =>
											update.mutate({
												id: client.id,
												body: { enabled: !client.enabled },
											})
										}
									>
										{client.enabled ? copy.common.disable : copy.common.enable}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => setEditing(client.id)}
									>
										{copy.common.edit}
									</Button>
									<ConfirmButton
										compact
										label={`${copy.common.delete} ${client.name}`}
										onConfirm={() => remove.mutate(client.id)}
									/>
								</span>
							</li>
						)
					})}
				</ul>
			)}
		</>
	)
}
