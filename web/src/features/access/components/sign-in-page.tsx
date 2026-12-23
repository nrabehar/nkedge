import { IconPlus } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { AdminHeader, AdminLoading, AdminNotice } from '#/admin/components/admin-header'
import { ConfirmButton } from '#/admin/components/confirm-button'
import { ProviderIcon } from '#/auth/components/provider-icon'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { toast } from '@ui/toast-manager'

import { accessApi, type ProviderInput } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { accessErrorMessage, useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { ProviderForm } from './provider-form'

export const SignInPage = () => {
	const providers = useAccessQuery(['providers'], accessApi.providers)
	const presets = useAccessQuery(['presets'], accessApi.presets)
	const [adding, setAdding] = useState(false)
	const [editing, setEditing] = useState<string | null>(null)
	const create = useAccessMutation(accessApi.createProvider, () => copy.common.created)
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
			<AdminHeader
				title={copy.signIn.title}
				description={copy.signIn.description}
				actions={
					!adding && (
						<Button size="sm" onClick={() => setAdding(true)}>
							<IconPlus aria-hidden="true" />
							{copy.signIn.add}
						</Button>
					)
				}
			/>
			{adding && presets.data && (
				<ProviderForm
					presets={presets.data}
					pending={create.isPending}
					onCancel={() => setAdding(false)}
					onSubmit={(input) =>
						create.mutate(input, { onSuccess: () => setAdding(false) })
					}
				/>
			)}
			{providers.isPending && <AdminLoading />}
			{providers.data && list.length === 0 && !adding && (
				<AdminNotice>{copy.signIn.empty}</AdminNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col gap-3">
					{list.map((provider) =>
						editing === provider.id && presets.data ? (
							<li key={provider.id}>
								<ProviderForm
									presets={presets.data}
									provider={provider}
									pending={update.isPending}
									onCancel={() => setEditing(null)}
									onSubmit={(body) =>
										update.mutate(
											{ id: provider.id, body },
											{ onSuccess: () => setEditing(null) },
										)
									}
								/>
							</li>
						) : (
							<li
								key={provider.id}
								className="flex flex-col gap-3 rounded-lg border p-4"
							>
								<div className="flex flex-wrap items-center justify-between gap-3">
									<span className="flex items-center gap-2 text-sm font-medium">
										<ProviderIcon icon={provider.icon} className="size-4" />
										{provider.name}
										<span className="font-mono text-xs font-normal text-muted-foreground">
											{provider.slug}
										</span>
										{!provider.enabled && (
											<span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-normal text-muted-foreground">
												{copy.common.disabled}
											</span>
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
						),
					)}
				</ul>
			)}
		</>
	)
}
