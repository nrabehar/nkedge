import { IconPlus } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { ProviderIcon } from '#/auth'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Status } from '@ui/status'
import { toast } from '@ui/toast-manager'

import { accessApi, type ProviderInput } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { secretReference } from '../engine/secret-reference'
import { accessErrorMessage, useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { ProviderForm } from './provider-form'

const storeSecret = async (input: ProviderInput, secret: string): Promise<ProviderInput> => {
	if (secret === '') return input
	const name = `sign-in-${input.slug}`
	await accessApi.saveSecret(name, secret)
	return { ...input, clientSecret: secretReference(name) }
}

type Saved = { input: ProviderInput; secret: string }

export const SignInPage = () => {
	const providers = useAccessQuery(['providers'], accessApi.providers)
	const presets = useAccessQuery(['presets'], accessApi.presets)
	const [adding, setAdding] = useState(false)
	const [editing, setEditing] = useState<string | null>(null)
	const create = useAccessMutation(
		async ({ input, secret }: Saved) =>
			accessApi.createProvider(await storeSecret(input, secret)),
		() => copy.common.created,
	)
	const edit = useAccessMutation(
		async ({ id, input, secret }: Saved & { id: string }) =>
			accessApi.updateProvider(id, await storeSecret(input, secret)),
		() => copy.common.saved,
	)
	const update = useAccessMutation(
		(args: { id: string; body: Partial<ProviderInput> }) =>
			accessApi.updateProvider(args.id, args.body),
		() => copy.common.saved,
	)
	const remove = useAccessMutation(
		(id: string) => accessApi.removeProvider(id),
		() => copy.common.deleted,
	)
	const test = useMutation({
		mutationFn: accessApi.testProvider,
		onSuccess: (result) =>
			result.ok
				? toast.success(copy.signIn.testOk)
				: toast.error(fillIn(copy.signIn.testFailed, { message: result.message ?? '' })),
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
	const list = providers.data ?? []

	return (
		<>
			<PageHeader
				title={copy.signIn.title}
				description={copy.signIn.description}
				actions={
					<Button size="sm" onClick={() => setAdding(true)}>
						<IconPlus aria-hidden="true" />
						{copy.signIn.add}
					</Button>
				}
			/>
			{adding && presets.data && (
				<ProviderForm
					presets={presets.data}
					takenSlugs={list.map((provider) => provider.slug)}
					pending={create.isPending}
					onCancel={() => setAdding(false)}
					onSubmit={(input, secret) =>
						create.mutate({ input, secret }, { onSuccess: () => setAdding(false) })
					}
				/>
			)}
			{providers.isPending && <PageLoading />}
			{providers.data && list.length === 0 && (
				<PageNotice title={copy.signIn.emptyTitle}>{copy.signIn.empty}</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col gap-3">
					{list.map((provider) => (
						<li key={provider.id} className="flex flex-col gap-3 rounded-lg border p-4">
							{editing === provider.id && presets.data && (
								<ProviderForm
									presets={presets.data}
									provider={provider}
									takenSlugs={list
										.filter((item) => item.id !== provider.id)
										.map((item) => item.slug)}
									pending={edit.isPending}
									onCancel={() => setEditing(null)}
									onSubmit={(input, secret) =>
										edit.mutate(
											{ id: provider.id, input, secret },
											{ onSuccess: () => setEditing(null) },
										)
									}
								/>
							)}
							<div className="flex flex-wrap items-center justify-between gap-3">
								<span className="flex items-center gap-2 text-sm font-medium">
									<ProviderIcon icon={provider.icon} className="size-4" />
									{provider.name}
									<span className="font-mono text-xs font-normal text-muted-foreground">
										{provider.slug}
									</span>
									{!provider.enabled && (
										<Status level="off" className="text-xs font-normal">
											{copy.common.disabled}
										</Status>
									)}
								</span>
								<span className="flex items-center gap-1">
									<Button
										size="sm"
										variant="ghost"
										disabled={test.isPending}
										onClick={() => test.mutate(provider.id)}
									>
										{copy.signIn.test}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={() =>
											update.mutate({
												id: provider.id,
												body: { enabled: !provider.enabled },
											})
										}
									>
										{provider.enabled
											? copy.common.disable
											: copy.common.enable}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => setEditing(provider.id)}
									>
										{copy.common.edit}
									</Button>
									<ConfirmButton
										compact
										label={`${copy.common.delete} ${provider.name}`}
										onConfirm={() => remove.mutate(provider.id)}
									/>
								</span>
							</div>
							<label className="flex flex-col gap-1 text-xs text-muted-foreground">
								{copy.signIn.callback} · {copy.signIn.callbackHint}
								<Input
									readOnly
									value={provider.callbackUrl}
									className="font-mono text-xs"
									onFocus={(event) => event.target.select()}
								/>
							</label>
						</li>
					))}
				</ul>
			)}
		</>
	)
}
