import { IconCheck, IconCopy, IconPlus, IconX } from '@tabler/icons-react'
import { useState } from 'react'

import {
	AdminHeader,
	AdminLoading,
	AdminNotice,
	AdminSection,
} from '#/admin/components/admin-header'
import { ConfirmButton } from '#/admin/components/confirm-button'
import { describeGrant, words } from '#/auth/engine/describe-grant'
import { formatMoment, formatRelative } from '#/auth/engine/moment'
import { useAccessModel } from '#/auth/hooks/use-model'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import {
	accessApi,
	type InvitationGrant,
	type InvitationInput,
	type Labelled,
} from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { relationsFor, typesFor } from '../engine/model'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { EntityPicker } from './entity-picker'

const INVITED = { type: 'user', relation: '' }

const GrantPicker = ({
	onAdd,
}: {
	onAdd: (grant: InvitationGrant & { label: string }) => void
}) => {
	const model = useAccessModel()
	const [objectType, setObjectType] = useState('platform')
	const [object, setObject] = useState<Labelled | null>(null)
	const [relation, setRelation] = useState('')
	if (!model.data) return null
	const data = model.data
	const objectId = objectType === 'platform' ? data.platformId : object?.id
	return (
		<div className="flex flex-wrap items-end gap-2">
			<Select
				aria-label={copy.grants.objectType}
				value={objectType}
				className="w-44"
				onValueChange={(value) => {
					setObjectType(value)
					setObject(null)
					setRelation('')
				}}
			>
				{typesFor(data, INVITED).map((type) => (
					<option key={type} value={type}>
						{words(type)}
					</option>
				))}
			</Select>
			{objectType !== 'platform' && (
				<div className="w-56">
					<EntityPicker
						type={objectType}
						value={object}
						label={copy.grants.object}
						onChange={setObject}
					/>
				</div>
			)}
			<Select
				aria-label={copy.grants.relation}
				value={relation}
				placeholder={copy.grants.relation}
				className="w-44"
				onValueChange={setRelation}
			>
				{relationsFor(data, objectType, INVITED).map((item) => (
					<option key={item.name} value={item.name}>
						{words(item.name)}
					</option>
				))}
			</Select>
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={!objectId || !relation}
				onClick={() => {
					if (!objectId) return
					onAdd({ objectType, objectId, relation, label: object?.label ?? '' })
					setRelation('')
					setObject(null)
				}}
			>
				<IconPlus aria-hidden="true" />
				{copy.invitations.addGrant}
			</Button>
		</div>
	)
}

const LinkReveal = ({ link, onDone }: { link: string; onDone: () => void }) => {
	const [copied, setCopied] = useState(false)
	return (
		<div
			aria-live="polite"
			className="flex flex-col gap-3 rounded-lg border border-primary/40 p-4"
		>
			<p className="text-sm font-medium">{copy.invitations.linkHint}</p>
			<div className="flex gap-2">
				<Input
					readOnly
					value={link}
					className="font-mono text-xs"
					onFocus={(event) => event.target.select()}
				/>
				<Button
					variant="outline"
					onClick={() =>
						void navigator.clipboard.writeText(link).then(() => setCopied(true))
					}
				>
					{copied ? <IconCheck aria-hidden="true" /> : <IconCopy aria-hidden="true" />}
					{copied ? copy.common.copied : copy.common.copy}
				</Button>
			</div>
			<div>
				<Button size="sm" onClick={onDone}>
					{copy.common.back}
				</Button>
			</div>
		</div>
	)
}

const InvitationForm = ({
	onCreated,
	onCancel,
}: {
	onCreated: (link: string) => void
	onCancel: () => void
}) => {
	const settings = useAccessQuery(['settings'], accessApi.settings)
	const [email, setEmail] = useState('')
	const [note, setNote] = useState('')
	const [days, setDays] = useState('')
	const [maxUses, setMaxUses] = useState('1')
	const [grants, setGrants] = useState<(InvitationGrant & { label: string })[]>([])
	const create = useAccessMutation(
		(input: InvitationInput) => accessApi.createInvitation(input),
		() => copy.common.created,
	)
	const defaultDays = settings.data?.invitationDays

	return (
		<form
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				create.mutate(
					{
						email: email.trim() || null,
						note: note.trim(),
						grants: grants.map(({ objectType, objectId, relation }) => ({
							objectType,
							objectId,
							relation,
						})),
						maxUses: Number(maxUses) || 1,
						...(days ? { expiresInDays: Number(days) } : {}),
					},
					{ onSuccess: (result) => onCreated(result.link) },
				)
			}}
		>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.invitations.email}
					<Input
						type="email"
						value={email}
						autoComplete="off"
						onChange={(event) => setEmail(event.target.value)}
					/>
					<span className="text-xs text-muted-foreground">
						{copy.invitations.emailHint}
					</span>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.invitations.note}
					<Input
						value={note}
						maxLength={300}
						onChange={(event) => setNote(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.invitations.days}
					<Input
						type="number"
						min={1}
						max={90}
						value={days}
						placeholder={defaultDays === undefined ? undefined : String(defaultDays)}
						onChange={(event) => setDays(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.invitations.maxUses}
					<Input
						type="number"
						min={1}
						max={1000}
						value={maxUses}
						onChange={(event) => setMaxUses(event.target.value)}
					/>
				</label>
			</div>
			<fieldset className="flex flex-col gap-2">
				<legend className="pb-1 text-sm">{copy.invitations.grants}</legend>
				{grants.length > 0 && (
					<ul className="flex flex-wrap gap-1.5">
						{grants.map((grant, index) => (
							<li
								key={`${grant.objectType}:${grant.objectId}#${grant.relation}`}
								className="flex items-center gap-1 rounded-md bg-muted py-0.5 pr-1 pl-2 text-xs font-medium"
							>
								{describeGrant(grant)}
								{grant.label && (
									<span className="text-muted-foreground">{grant.label}</span>
								)}
								<Button
									type="button"
									variant="ghost"
									size="icon-xs"
									aria-label={`${copy.common.delete} ${describeGrant(grant)}`}
									onClick={() =>
										setGrants((current) =>
											current.filter((_, position) => position !== index),
										)
									}
								>
									<IconX />
								</Button>
							</li>
						))}
					</ul>
				)}
				<GrantPicker
					onAdd={(grant) =>
						setGrants((current) =>
							current.some(
								(item) =>
									item.objectType === grant.objectType &&
									item.objectId === grant.objectId &&
									item.relation === grant.relation,
							)
								? current
								: [...current, grant],
						)
					}
				/>
			</fieldset>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={create.isPending}>
					{copy.common.create}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onCancel}>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}

export const InvitationsPage = () => {
	const invitations = useAccessQuery(['invitations'], accessApi.invitations)
	const [open, setOpen] = useState(false)
	const [link, setLink] = useState<string | null>(null)
	const [now] = useState(() => Date.now())
	const revoke = useAccessMutation(
		(id: string) => accessApi.revokeInvitation(id),
		() => copy.common.revoked,
	)
	const list = invitations.data ?? []

	return (
		<>
			<AdminHeader
				title={copy.invitations.title}
				description={copy.invitations.description}
				actions={
					!open &&
					!link && (
						<Button size="sm" onClick={() => setOpen(true)}>
							<IconPlus aria-hidden="true" />
							{copy.invitations.new}
						</Button>
					)
				}
			/>
			{link && <LinkReveal link={link} onDone={() => setLink(null)} />}
			{open && (
				<InvitationForm
					onCancel={() => setOpen(false)}
					onCreated={(value) => {
						setOpen(false)
						setLink(value)
					}}
				/>
			)}
			{invitations.isPending && <AdminLoading />}
			{invitations.data && list.length === 0 && !open && (
				<AdminNotice>{copy.invitations.empty}</AdminNotice>
			)}
			{list.length > 0 && (
				<AdminSection title={copy.invitations.title}>
					<ul className="flex flex-col divide-y rounded-lg border text-sm">
						{list.map((invitation) => (
							<li
								key={invitation.id}
								className={cn(
									'flex flex-wrap items-center justify-between gap-3 px-4 py-3',
									invitation.status !== 'active' && 'text-muted-foreground',
								)}
							>
								<div className="flex min-w-0 flex-col gap-1">
									<span className="flex flex-wrap items-center gap-2 font-medium">
										{invitation.email ||
											invitation.note ||
											formatMoment(invitation.createdAt)}
										<span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-normal text-muted-foreground">
											{copy.invitations.status[invitation.status]}
										</span>
									</span>
									<span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
										{invitation.email && invitation.note && (
											<span>{invitation.note}</span>
										)}
										<span>
											{invitation.grants
												.map((grant) => describeGrant(grant))
												.join(', ') || copy.common.none}
										</span>
										<span>
											{copy.invitations.uses} {invitation.uses}/
											{invitation.maxUses}
										</span>
										<span title={formatMoment(invitation.expiresAt)}>
											{copy.invitations.expires}{' '}
											{formatRelative(invitation.expiresAt, now)}
										</span>
									</span>
								</div>
								{invitation.status === 'active' && (
									<ConfirmButton
										compact
										label={`${copy.common.revoke} ${invitation.email ?? invitation.id}`}
										onConfirm={() => revoke.mutate(invitation.id)}
									/>
								)}
							</li>
						))}
					</ul>
				</AdminSection>
			)}
		</>
	)
}
