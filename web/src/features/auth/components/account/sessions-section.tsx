import { IconDeviceDesktop, IconDeviceMobile } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'

import { accountApi } from '../../api/account-api'
import { accountCopy as copy, fillAuth } from '../../copy'
import { formatMoment, formatRelative } from '../../engine/moment'
import { describeAgent, describeMethods } from '../../engine/session-labels'
import { useAccountMutation, useAccountQuery } from '../../hooks/use-account'
import { Row, Rows, Section, Tag } from './section'

export const SessionsSection = () => {
	const sessions = useAccountQuery('sessions', accountApi.sessions)
	const [now] = useState(() => Date.now())
	const end = useAccountMutation(
		(id: string) => accountApi.endSession(id),
		() => copy.sessions.ended,
	)
	const endOthers = useAccountMutation(
		() => accountApi.endOtherSessions(),
		(result) => fillAuth(copy.sessions.endedOthers, { count: String(result.revoked) }),
	)
	const list = sessions.data ?? []
	const others = list.filter((session) => !session.current).length

	return (
		<Section
			id="sessions"
			title={copy.sessions.title}
			description={copy.sessions.description}
			actions={
				others > 0 && (
					<Button
						size="sm"
						variant="outline"
						disabled={endOthers.isPending}
						onClick={() => endOthers.mutate(undefined)}
					>
						{copy.sessions.endOthers}
					</Button>
				)
			}
		>
			{list.length > 0 && (
				<Rows>
					{list.map((session) => {
						const Icon =
							session.kind === 'native' ? IconDeviceMobile : IconDeviceDesktop
						const label =
							session.kind === 'native'
								? [session.client, session.device].filter(Boolean).join(' · ') ||
									copy.sessions.native
								: (describeAgent(session.userAgent) ?? copy.sessions.browser)
						return (
							<Row
								key={session.id}
								title={
									<>
										<Icon
											aria-hidden="true"
											className="size-4 text-muted-foreground"
										/>
										{label}
										{session.current && <Tag>{copy.sessions.current}</Tag>}
									</>
								}
								meta={
									<>
										<span title={formatMoment(session.lastSeenAt)}>
											{fillAuth(copy.sessions.seen, {
												when: formatRelative(session.lastSeenAt, now),
											})}
										</span>
										{session.ip && <span>{session.ip}</span>}
										<span>
											{fillAuth(copy.sessions.via, {
												methods: describeMethods(session.authMethods),
											})}
										</span>
									</>
								}
								actions={
									!session.current && (
										<Button
											size="sm"
											variant="ghost"
											disabled={end.isPending}
											onClick={() => end.mutate(session.id)}
										>
											{copy.sessions.end}
										</Button>
									)
								}
							/>
						)
					})}
				</Rows>
			)}
		</Section>
	)
}
