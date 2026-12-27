import { IconBrandAndroid, IconBrandApple, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'
import { Status } from '@ui/status'
import { Textarea } from '@ui/textarea'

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
		<FormDialog
			title={client ? `${copy.common.edit} ${client.name}` : copy.apps.add}
			description={copy.apps.description}
			submitLabel={client ? copy.common.save : copy.common.create}
			pending={pending}
			disabled={
				!name.trim() || !clientId.trim() || !appId.trim() || lines(redirects).length === 0
			}
			disabledReason={copy.apps.incomplete}
			onClose={onCancel}
			onSubmit={() =>
				onSubmit({
					clientId: clientId.trim(),
					name: name.trim(),
					platform,
					appId: appId.trim(),
					redirectUris: lines(redirects),
					certificateHashes: platform === 'android' ? lines(certificates) : [],
					enabled: client?.enabled ?? true,
				})
			}
		>
			<Field label={copy.common.name}>
				{(control) => (
					<Input
						{...control}
						value={name}
						maxLength={80}
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>
			<div className="flex flex-col gap-1.5">
				<span className="text-sm font-medium">{copy.apps.platform}</span>
				<Segmented
					label={copy.apps.platform}
					className="w-fit"
					value={platform}
					options={PLATFORMS.map((value) => ({
						value,
						label: copy.apps.platforms[value],
					}))}
					onChange={setPlatform}
				/>
			</div>
			<Field label={copy.apps.appId} hint={copy.apps.appIdHints[platform]}>
				{(control) => (
					<Input
						{...control}
						value={appId}
						spellCheck={false}
						className="font-mono"
						onChange={(event) => setAppId(event.target.value)}
					/>
				)}
			</Field>
			<Field label={copy.apps.clientId} hint={copy.apps.clientIdHint}>
				{(control) => (
					<Input
						{...control}
						value={clientId}
						spellCheck={false}
						className="font-mono"
						onChange={(event) => setClientId(event.target.value)}
					/>
				)}
			</Field>
			<Field label={copy.apps.redirects} hint={copy.apps.redirectsHint}>
				{(control) => (
					<Textarea
						{...control}
						value={redirects}
						spellCheck={false}
						className="min-h-20 font-mono"
						onChange={(event) => setRedirects(event.target.value)}
					/>
				)}
			</Field>
			{platform === 'android' && (
				<Field label={copy.apps.certificates} hint={copy.apps.certificatesHint}>
					{(control) => (
						<Textarea
							{...control}
							value={certificates}
							spellCheck={false}
							className="min-h-20 font-mono text-xs"
							onChange={(event) => setCertificates(event.target.value)}
						/>
					)}
				</Field>
			)}
		</FormDialog>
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
			<PageHeader
				title={copy.apps.title}
				description={copy.apps.description}
				actions={
					<Button size="sm" onClick={() => setAdding(true)}>
						<IconPlus aria-hidden="true" />
						{copy.apps.add}
					</Button>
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
			{clients.isPending && <PageLoading />}
			{clients.data && list.length === 0 && (
				<PageNotice title={copy.apps.emptyTitle}>{copy.apps.empty}</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col gap-3">
					{list.map((client) => {
						const Icon = client.platform === 'ios' ? IconBrandApple : IconBrandAndroid
						return (
							<li
								key={client.id}
								className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm"
							>
								{editing === client.id && (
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
								)}
								<span className="flex min-w-0 flex-col gap-0.5">
									<span className="flex items-center gap-2 font-medium">
										<Icon aria-hidden="true" className="size-4" />
										{client.name}
										{!client.enabled && (
											<Status level="off" className="text-xs font-normal">
												{copy.common.disabled}
											</Status>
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
