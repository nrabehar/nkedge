import { startRegistration } from '@simplewebauthn/browser'
import { IconFingerprint } from '@tabler/icons-react'
import { useState } from 'react'

import { ConfirmButton } from '#/admin/components/confirm-button'
import { Button } from '@ui/button'

import { accountApi } from '../../api/account-api'
import { accountCopy as copy } from '../../copy'
import { formatMoment } from '../../engine/moment'
import { passkeysAvailable } from '../../engine/passkeys'
import { useAccountMutation, useAccountQuery } from '../../hooks/use-account'
import { InlineRename } from './inline-rename'
import { Empty, Row, Rows, Section, Tag } from './section'

const deviceName = (): string => {
	const agent = navigator.userAgent
	const platform = [
		['iPhone', /iPhone/],
		['iPad', /iPad/],
		['Android', /Android/],
		['Mac', /Macintosh/],
		['Windows', /Windows/],
		['Linux', /Linux/],
	] as const
	return platform.find(([, pattern]) => pattern.test(agent))?.[0] ?? copy.passkeys.defaultName
}

export const PasskeysSection = () => {
	const passkeys = useAccountQuery('passkeys', accountApi.passkeys)
	const [adding, setAdding] = useState(false)
	const add = useAccountMutation(
		async () => {
			const { flowId, options } = await accountApi.passkeyOptions()
			const credential = await startRegistration({ optionsJSON: options })
			return accountApi.addPasskey(flowId, credential, deviceName())
		},
		() => copy.passkeys.added,
	)
	const rename = useAccountMutation(
		(args: { id: string; name: string }) => accountApi.renamePasskey(args.id, args.name),
		() => copy.saved,
	)
	const remove = useAccountMutation(
		(id: string) => accountApi.removePasskey(id),
		() => copy.removed,
	)
	const list = passkeys.data ?? []

	return (
		<Section
			id="passkeys"
			title={copy.passkeys.title}
			description={copy.passkeys.description}
			actions={
				passkeysAvailable() && (
					<Button
						size="sm"
						disabled={adding}
						onClick={() => {
							setAdding(true)
							add.mutate(undefined, { onSettled: () => setAdding(false) })
						}}
					>
						<IconFingerprint aria-hidden="true" />
						{copy.passkeys.add}
					</Button>
				)
			}
		>
			{passkeys.data && list.length === 0 && <Empty>{copy.passkeys.empty}</Empty>}
			{list.length > 0 && (
				<Rows>
					{list.map((passkey) => (
						<Row
							key={passkey.id}
							title={
								<>
									{passkey.name}
									<Tag>
										{passkey.backedUp
											? copy.passkeys.synced
											: copy.passkeys.device}
									</Tag>
								</>
							}
							meta={
								<>
									<span>
										{copy.passkeys.created} {formatMoment(passkey.createdAt)}
									</span>
									<span>
										{copy.passkeys.used}{' '}
										{passkey.lastUsedAt
											? formatMoment(passkey.lastUsedAt)
											: copy.never}
									</span>
								</>
							}
							actions={
								<>
									<InlineRename
										value={passkey.name}
										label={passkey.name}
										onSave={(name) => rename.mutate({ id: passkey.id, name })}
									/>
									<ConfirmButton
										compact
										label={`${copy.remove} ${passkey.name}`}
										onConfirm={() => remove.mutate(passkey.id)}
									/>
								</>
							}
						/>
					))}
				</Rows>
			)}
		</Section>
	)
}
