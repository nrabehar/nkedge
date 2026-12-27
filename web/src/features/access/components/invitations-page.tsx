import { IconCheck, IconCopy, IconPlus, IconX } from '@tabler/icons-react'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import {
	describeGrant,
	kindName,
	roleName,
	formatMoment,
	formatRelative,
	useAccessModel,
} from '#/auth'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { ChoiceCards } from '@ui/choice-cards'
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
import { DurationSelect } from './duration-select'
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
				}}
			>
				{typesFor(data, INVITED).map((type) => (
					<option key={type} value={type}>
						{kindName(type)}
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
				value=""
				placeholder={copy.grants.relation}
				className="w-56"
				disabled={!objectId}
				onValueChange={(relation) => {
					if (!objectId) return
					onAdd({ objectType, objectId, relation, label: object?.label ?? '' })
					setObject(null)
				}}
			>
				{relationsFor(data, objectType, INVITED).map((item) => (
					<option key={item.name} value={item.name}>
						{roleName(objectType, item.name)}
					</option>
				))}
			</Select>
		</div>
	)
}

const LinkReveal = ({ link, onDone }: { link: string; onDone: () => void }) => {
	const [copied, setCopied] = useState(false)
	return (
		<DetailDialog
			title={copy.invitations.linkTitle}
			description={copy.invitations.linkHint}
			onClose={onDone}
		>
			<div className="flex gap-2">
				<Input
					readOnly
					aria-label={copy.invitations.linkTitle}
					value={link}
					className="font-mono text-xs"
					onFocus={(event) => event.target.select()}
				/>
				<Button
					onClick={() =>
						void navigator.clipboard.writeText(link).then(() => setCopied(true))
					}
				>
					{copied ? <IconCheck aria-hidden="true" /> : <IconCopy aria-hidden="true" />}
					{copied ? copy.common.copied : copy.common.copy}
				</Button>
			</div>
		</DetailDialog>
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
	const [days, setDays] = useState<number>()
	const [audience, setAudience] = useState<'one' | 'group'>('one')
	const [maxUses, setMaxUses] = useState('10')
	const [grants, setGrants] = useState<(InvitationGrant & { label: string })[]>([])
	const create = useAccessMutation(
		(input: InvitationInput) => accessApi.createInvitation(input),
		() => copy.common.created,
	)
	const defaultDays = settings.data?.invitationDays

	return (
		<FormDialog
			title={copy.invitations.new}
			description={copy.invitations.description}
			submitLabel={copy.common.create}
			pending={create.isPending}
			dirty={grants.length > 0}
			onClose={onCancel}
			onSubmit={() =>
				create.mutate(
					{
						email: audience === 'one' ? email.trim() || null : null,
						note: note.trim(),
						grants: grants.map(({ objectType, objectId, relation }) => ({
							objectType,
							objectId,
							relation,
						})),
						maxUses: audience === 'one' ? 1 : Number(maxUses) || 1,
						...(days ? { expiresInDays: days } : {}),
					},
					{ onSuccess: (result) => onCreated(result.link) },
				)
			}
		>
			<ChoiceCards
				label={copy.invitations.audience}
				value={audience}
				options={[
					{ value: 'one', ...copy.invitations.audiences.one },
					{ value: 'group', ...copy.invitations.audiences.group },
				]}
				onChange={setAudience}
			/>
			{audience === 'one' ? (
				<Field label={copy.invitations.email} hint={copy.invitations.emailHint}>
					{(control) => (
						<Input
							{...control}
							type="email"
							value={email}
							autoComplete="off"
							onChange={(event) => setEmail(event.target.value)}
						/>
					)}
				</Field>
			) : (
				<Field label={copy.invitations.maxUses}>
					{(control) => (
						<Input
							{...control}
							type="number"
							min={1}
							max={1000}
							required
							className="w-28"
							value={maxUses}
							onChange={(event) => setMaxUses(event.target.value)}
						/>
					)}
				</Field>
			)}
			<fieldset className="flex flex-col gap-2">
				<legend className="pb-1.5 text-sm font-medium">{copy.invitations.grants}</legend>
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
			{defaultDays !== undefined && (
				<div className="flex flex-col gap-1.5">
					<span className="text-sm font-medium">{copy.invitations.days}</span>
					<DurationSelect
						label={copy.invitations.days}
						value={days ?? defaultDays}
						unit="days"
						presets={[1, 3, 7, 14, 30]}
						max={90}
						onChange={setDays}
					/>
				</div>
			)}
			<Field label={copy.invitations.note}>
				{(control) => (
					<Input
						{...control}
						value={note}
						maxLength={300}
						onChange={(event) => setNote(event.target.value)}
					/>
				)}
			</Field>
		</FormDialog>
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
			<PageHeader
				title={copy.invitations.title}
				description={copy.invitations.description}
				actions={
					list.length > 0 && (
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
			{invitations.isPending && <PageLoading />}
			{invitations.data && list.length === 0 && (
				<PageNotice
					title={copy.invitations.empty}
					action={
						<Button size="sm" onClick={() => setOpen(true)}>
							<IconPlus aria-hidden="true" />
							{copy.invitations.new}
						</Button>
					}
				>
					{copy.invitations.emptyHint}
				</PageNotice>
			)}
			{list.length > 0 && (
				<PageSection title={copy.invitations.title}>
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
				</PageSection>
			)}
		</>
	)
}
