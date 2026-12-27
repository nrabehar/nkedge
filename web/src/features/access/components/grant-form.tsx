import { useState } from 'react'
import type { ReactNode } from 'react'

import { kindName, roleHint, roleName, subjectName, useAccessModel } from '#/auth'
import { ChoiceCards } from '@ui/choice-cards'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { accessApi, type Labelled, type RelationshipInput } from '../api/access-api'
import { accessCopy } from '../copy'
import { receiversFor, relationsFor, typesFor } from '../engine/model'
import { useAccessMutation } from '../hooks/use-access'
import { EntityPicker } from './entity-picker'

const copy = accessCopy.grants
const FEW_ROLES = 4

export interface FixedSubject {
	type: string
	id: string
	relation: string
}

const Question = ({
	label,
	hint,
	children,
}: {
	label: string
	hint?: string | undefined
	children: ReactNode
}) => (
	<div className="flex flex-col gap-1.5 text-sm">
		<span className="font-medium">{label}</span>
		{children}
		{hint && <span className="text-muted-foreground">{hint}</span>}
	</div>
)

export const GrantForm = ({
	object,
	relation: fixedRelation,
	subject: fixedSubject,
	onDone,
}: {
	object?: { type: string; id: string }
	relation?: string
	subject?: FixedSubject
	onDone: () => void
}) => {
	const model = useAccessModel()
	const [receiver, setReceiver] = useState('user')
	const [who, setWho] = useState<Labelled | null>(null)
	const [objectType, setObjectType] = useState(object?.type ?? 'platform')
	const [target, setTarget] = useState<Labelled | null>(null)
	const [relation, setRelation] = useState(fixedRelation ?? '')
	const [until, setUntil] = useState('')
	const [now] = useState(() => new Date().toISOString().slice(0, 16))
	const grant = useAccessMutation(
		(input: RelationshipInput) => accessApi.grant(input),
		() => copy.granted,
	)

	if (!model.data) return null
	const data = model.data
	const receivers = receiversFor(data, object?.type, fixedRelation)
	const option = receivers.find((item) => item.key === receiver) ?? receivers[0]
	const subject = fixedSubject ?? option
	const types = object ? [object.type] : typesFor(data, subject)
	const type = types.includes(objectType) ? objectType : (types[0] ?? '')
	const relations = relationsFor(data, type, subject)
	const chosen = relations.find((item) => item.name === relation)
	const objectId = object?.id ?? (type === 'platform' ? data.platformId : target?.id)
	const subjectId = fixedSubject?.id ?? (option?.wildcard ? '*' : who?.id)
	const roles = relations.map((item) => ({
		value: item.name,
		label: roleName(type, item.name),
		hint: roleHint(type, item.name),
	}))

	return (
		<FormDialog
			title={copy.add}
			description={copy.formHint}
			submitLabel={copy.grant}
			pending={grant.isPending}
			disabled={!objectId || !subjectId || !chosen}
			disabledReason={copy.incomplete}
			dirty={who !== null || target !== null || (!fixedRelation && relation !== '')}
			onClose={onDone}
			onSubmit={() => {
				if (!objectId || !subjectId || !subject || !chosen) return
				grant.mutate(
					{
						objectType: type,
						objectId,
						relation: chosen.name,
						subjectType: subject.type,
						subjectId,
						subjectRelation: subject.relation,
						expiresAt: until ? new Date(until) : null,
					},
					{ onSuccess: onDone },
				)
			}}
		>
			{!fixedSubject && option && (
				<div className="grid items-start gap-4 sm:grid-cols-2">
					<Question label={copy.subjectType}>
						<Select
							aria-label={copy.subjectType}
							value={option.key}
							onValueChange={(key) => {
								setReceiver(key)
								setWho(null)
							}}
						>
							{receivers.map((item) => (
								<option key={item.key} value={item.key}>
									{item.wildcard
										? copy.everyone
										: subjectName(item.type, item.relation)}
								</option>
							))}
						</Select>
					</Question>
					{!option.wildcard && (
						<Question label={copy.subject}>
							<EntityPicker
								type={option.type}
								value={who}
								label={copy.subject}
								onChange={setWho}
							/>
						</Question>
					)}
				</div>
			)}
			{!object && (
				<div className="grid items-start gap-4 sm:grid-cols-2">
					<Question label={copy.objectType}>
						<Select
							aria-label={copy.objectType}
							value={type}
							onValueChange={(next) => {
								setObjectType(next)
								setTarget(null)
								setRelation('')
							}}
						>
							{types.map((item) => (
								<option key={item} value={item}>
									{kindName(item)}
								</option>
							))}
						</Select>
					</Question>
					{type !== 'platform' && (
						<Question label={copy.object}>
							<EntityPicker
								type={type}
								value={target}
								label={copy.object}
								onChange={setTarget}
							/>
						</Question>
					)}
				</div>
			)}
			{!fixedRelation &&
				(roles.length > FEW_ROLES ? (
					<Question label={copy.relation} hint={chosen && roleHint(type, chosen.name)}>
						<Select
							aria-label={copy.relation}
							value={chosen?.name ?? ''}
							placeholder={copy.relation}
							onValueChange={setRelation}
						>
							{roles.map((role) => (
								<option key={role.value} value={role.value}>
									{role.label}
								</option>
							))}
						</Select>
					</Question>
				) : (
					<ChoiceCards
						label={copy.relation}
						value={chosen?.name}
						options={roles}
						onChange={setRelation}
					/>
				))}
			<Question label={copy.expires} hint={copy.expiresHint}>
				<Input
					type="datetime-local"
					aria-label={copy.expires}
					value={until}
					min={now}
					className="sm:w-1/2"
					onChange={(event) => setUntil(event.target.value)}
				/>
			</Question>
		</FormDialog>
	)
}
