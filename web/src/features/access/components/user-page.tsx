import { IconPlus } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import {
	AdminHeader,
	AdminLoading,
	AdminNotice,
	AdminSection,
} from '#/admin/components/admin-header'
import { ConfirmButton } from '#/admin/components/confirm-button'
import { useCan, useSession } from '#/auth'
import { AuditList } from '#/auth/components/audit-list'
import { TokenRows } from '#/auth/components/token-rows'
import { words } from '#/auth/engine/describe-grant'
import { formatMoment, formatRelative } from '#/auth/engine/moment'
import { describeAgent, describeMethods } from '#/auth/engine/session-labels'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { accessApi } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { GrantForm } from './grant-form'
import { GrantList } from './grant-list'

export const UserPage = ({ userId }: { userId: string }) => {
	const navigate = useNavigate()
	const session = useSession()
	const canManage = useCan('manage_users')
	const canAudit = useCan('view_audit')
	const [now] = useState(() => Date.now())
	const [granting, setGranting] = useState(false)
	const [reason, setReason] = useState('')
	const user = useAccessQuery(['user', userId], () => accessApi.user(userId))
	const grants = useAccessQuery(['relationships', 'user', userId], () =>
		accessApi.relationships({ subjectType: 'user', subjectId: userId }),
	)
	const activity = useAccessQuery(
		['audit', 'actor', userId],
		() => accessApi.audit({ actorType: 'user', actorId: userId, limit: 50 }),
		canAudit,
	)
	const suspend = useAccessMutation(
		() => accessApi.suspend(userId, reason.trim()),
		() => copy.common.saved,
	)
	const reactivate = useAccessMutation(
		() => accessApi.reactivate(userId),
		() => copy.common.saved,
	)
	const signOut = useAccessMutation(
		() => accessApi.signOutUser(userId),
		() => copy.common.saved,
	)
	const revokeToken = useAccessMutation(
		(tokenId: string) => accessApi.revokeUserToken(userId, tokenId),
		() => copy.common.revoked,
	)
	const remove = useAccessMutation(
		() => accessApi.removeUser(userId),
		() => copy.common.deleted,
	)

	if (user.isPending) return <AdminLoading />
	if (!user.data) return <AdminNotice>{copy.errors.generic}</AdminNotice>
	const data = user.data
	const principal = session.data?.principal
	const self = principal?.type === 'user' && principal.user.id === userId
	const administer = canManage && !self
	const tokens = data.tokens.filter((token) => !token.revokedAt)

	return (
		<>
			<AdminHeader
				trail={[
					<Link key="users" to="/admin/access/users">
						{copy.users.title}
					</Link>,
					data.displayName,
				]}
				title={data.displayName}
				description={data.email ?? undefined}
				meta={
					<>
						<span>
							{copy.common.created_at} {formatMoment(data.createdAt)}
						</span>
						<span>
							{copy.users.lastSignIn}{' '}
							{data.lastSignInAt
								? formatRelative(data.lastSignInAt, now)
								: copy.common.never}
						</span>
						{data.status === 'suspended' && data.suspendedAt && (
							<span className="text-warning">
								{fillIn(copy.user.suspended, {
									date: formatMoment(data.suspendedAt),
								})}
								{data.suspendedReason ? ` · ${data.suspendedReason}` : ''}
							</span>
						)}
					</>
				}
				actions={
					administer && (
						<>
							{data.status === 'active' ? (
								<form
									className="flex items-center gap-2"
									onSubmit={(event) => {
										event.preventDefault()
										suspend.mutate(undefined)
									}}
								>
									<Input
										aria-label={copy.user.suspendReason}
										placeholder={copy.user.suspendReason}
										value={reason}
										maxLength={300}
										className="h-7 w-48"
										onChange={(event) => setReason(event.target.value)}
									/>
									<Button
										type="submit"
										size="sm"
										variant="outline"
										disabled={suspend.isPending}
									>
										{copy.user.suspend}
									</Button>
								</form>
							) : (
								<Button
									size="sm"
									variant="outline"
									disabled={reactivate.isPending}
									onClick={() => reactivate.mutate(undefined)}
								>
									{copy.user.reactivate}
								</Button>
							)}
							<Button
								size="sm"
								variant="outline"
								disabled={signOut.isPending}
								onClick={() => signOut.mutate(undefined)}
							>
								{copy.user.signOut}
							</Button>
							<ConfirmButton
								label={copy.user.delete}
								question={copy.user.deleteQuestion}
								onConfirm={() =>
									remove.mutate(undefined, {
										onSuccess: () =>
											void navigate({ to: '/admin/access/users' }),
									})
								}
							/>
						</>
					)
				}
			/>

			<AdminSection
				title={copy.grants.title}
				actions={
					!granting && (
						<Button size="sm" onClick={() => setGranting(true)}>
							<IconPlus aria-hidden="true" />
							{copy.grants.add}
						</Button>
					)
				}
			>
				{granting && (
					<GrantForm
						subject={{ type: 'user', id: userId, relation: '' }}
						onDone={() => setGranting(false)}
					/>
				)}
				<GrantList rows={grants.data ?? []} showSubject={false} />
			</AdminSection>

			<AdminSection title={copy.user.permissions}>
				<ul className="flex flex-wrap gap-1.5">
					{data.permissions.map((permission) => (
						<li
							key={permission}
							className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
						>
							{words(permission)}
						</li>
					))}
				</ul>
			</AdminSection>

			<AdminSection title={copy.user.methods}>
				{data.passkeys.length + data.identities.length + data.devices.length === 0 ? (
					<AdminNotice>{copy.user.noMethods}</AdminNotice>
				) : (
					<ul className="flex flex-col divide-y rounded-lg border text-sm">
						{data.passkeys.map((passkey) => (
							<li
								key={passkey.id}
								className="flex flex-wrap justify-between gap-2 px-4 py-2.5"
							>
								<span>
									{copy.user.passkey} · {passkey.name}
								</span>
								<span className="text-xs text-muted-foreground">
									{copy.common.lastUsed}{' '}
									{passkey.lastUsedAt
										? formatRelative(passkey.lastUsedAt, now)
										: copy.common.never}
								</span>
							</li>
						))}
						{data.identities.map((identity) => (
							<li
								key={identity.id}
								className="flex flex-wrap justify-between gap-2 px-4 py-2.5"
							>
								<span>
									{identity.provider.name}
									{identity.email ? ` · ${identity.email}` : ''}
								</span>
								<span className="text-xs text-muted-foreground">
									{copy.common.lastUsed}{' '}
									{identity.lastUsedAt
										? formatRelative(identity.lastUsedAt, now)
										: copy.common.never}
								</span>
							</li>
						))}
						{data.devices.map((device) => (
							<li
								key={device.id}
								className="flex flex-wrap justify-between gap-2 px-4 py-2.5"
							>
								<span>
									{copy.user.device} · {device.name}
								</span>
								<span className="text-xs text-muted-foreground">
									{copy.common.lastUsed}{' '}
									{device.lastUsedAt
										? formatRelative(device.lastUsedAt, now)
										: copy.common.never}
								</span>
							</li>
						))}
					</ul>
				)}
			</AdminSection>

			<AdminSection title={copy.user.sessions}>
				{data.sessions.length === 0 ? (
					<AdminNotice>{copy.user.noSessions}</AdminNotice>
				) : (
					<ul className="flex flex-col divide-y rounded-lg border text-sm">
						{data.sessions.map((item) => (
							<li
								key={item.id}
								className="flex flex-wrap justify-between gap-2 px-4 py-2.5"
							>
								<span>
									{describeAgent(item.userAgent) ?? words(item.kind)}
									<span className="text-muted-foreground">
										{' '}
										· {describeMethods(item.authMethods)}
									</span>
								</span>
								<span className="text-xs text-muted-foreground">
									{item.ip} · {formatRelative(item.lastSeenAt, now)}
								</span>
							</li>
						))}
					</ul>
				)}
			</AdminSection>

			<AdminSection title={copy.user.tokens}>
				{tokens.length === 0 ? (
					<AdminNotice>{copy.user.noTokens}</AdminNotice>
				) : (
					<TokenRows
						tokens={tokens}
						onRevoke={administer ? (tokenId) => revokeToken.mutate(tokenId) : undefined}
					/>
				)}
			</AdminSection>

			{canAudit && activity.data && activity.data.length > 0 && (
				<AdminSection title={copy.user.activity}>
					<AuditList events={activity.data} />
				</AdminSection>
			)}
		</>
	)
}
