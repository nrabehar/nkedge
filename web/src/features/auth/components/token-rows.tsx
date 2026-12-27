import { useState } from 'react'

import { ConfirmButton } from '@ui/confirm-button'

import type { ApiToken } from '../api/schemas'
import { accountCopy as copy } from '../copy'
import { actionName } from '../engine/plain-access'
import { formatMoment, formatRelative } from '../engine/moment'
import { Row, Rows, Tag } from './account/section'

export const TokenRows = ({
	tokens,
	onRevoke,
}: {
	tokens: ApiToken[]
	onRevoke?: (id: string) => void
}) => {
	const [now] = useState(() => Date.now())
	return (
		<Rows>
			{tokens.map((token) => (
				<Row
					key={token.id}
					title={
						<>
							{token.name}
							<span className="font-mono text-xs font-normal text-muted-foreground">
								{token.prefix}…
							</span>
						</>
					}
					meta={
						<>
							<span className="flex flex-wrap gap-1">
								{token.scopes.map((scope) => (
									<Tag key={scope}>{actionName('platform', scope)}</Tag>
								))}
							</span>
							<span>
								{copy.tokens.expires}{' '}
								{token.expiresAt ? (
									<time title={formatMoment(token.expiresAt)}>
										{formatRelative(token.expiresAt, now)}
									</time>
								) : (
									copy.tokens.expiresNever
								)}
							</span>
							<span>
								{copy.tokens.lastUsed}{' '}
								{token.lastUsedAt
									? formatRelative(token.lastUsedAt, now)
									: copy.never}
							</span>
						</>
					}
					actions={
						onRevoke && (
							<ConfirmButton
								compact
								label={`${copy.tokens.revoke} ${token.name}`}
								onConfirm={() => onRevoke(token.id)}
							/>
						)
					}
				/>
			))}
		</Rows>
	)
}
