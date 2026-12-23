import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'

import { accountApi } from '../../api/account-api'
import type { CreatedToken } from '../../api/schemas'
import { accountCopy as copy } from '../../copy'
import { useAccountMutation, useAccountQuery } from '../../hooks/use-account'
import { TokenForm, TokenReveal } from '../token-form'
import { TokenRows } from '../token-rows'
import { Empty, Section } from './section'

export const TokensSection = () => {
	const tokens = useAccountQuery('tokens', accountApi.tokens)
	const [open, setOpen] = useState(false)
	const [created, setCreated] = useState<CreatedToken | null>(null)
	const create = useAccountMutation(accountApi.createToken, () => copy.tokens.created)
	const revoke = useAccountMutation(
		(id: string) => accountApi.revokeToken(id),
		() => copy.tokens.revoked,
	)
	const list = (tokens.data ?? []).filter((token) => !token.revokedAt)

	return (
		<Section
			id="tokens"
			title={copy.tokens.title}
			description={copy.tokens.description}
			actions={
				!open &&
				!created && (
					<Button size="sm" onClick={() => setOpen(true)}>
						<IconPlus aria-hidden="true" />
						{copy.tokens.create}
					</Button>
				)
			}
		>
			{created && <TokenReveal created={created} onDone={() => setCreated(null)} />}
			{open && (
				<TokenForm
					pending={create.isPending}
					onCancel={() => setOpen(false)}
					onSubmit={(input) =>
						create.mutate(input, {
							onSuccess: (result) => {
								setOpen(false)
								setCreated(result)
							},
						})
					}
				/>
			)}
			{tokens.data && list.length === 0 && !open && <Empty>{copy.tokens.empty}</Empty>}
			{list.length > 0 && <TokenRows tokens={list} onRevoke={(id) => revoke.mutate(id)} />}
		</Section>
	)
}
