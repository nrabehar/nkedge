import { useId, useState } from 'react'

import { words } from '#/auth/engine/describe-grant'
import { useAccessModel } from '#/auth/hooks/use-model'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { accessApi, type Labelled, type RelationshipInput } from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { parseSubject, relationsFor, typesFor } from '../engine/model'
import { useAccessMutation } from '../hooks/use-access'
import { EntityPicker } from './entity-picker'

export interface FixedSubject {
	type: string
	id: string
	relation: string
}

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
	const ids = useId()
	const [objectType, setObjectType] = useState(object?.type ?? '')
	const [target, setTarget] = useState<Labelled | null>(null)
	const [relation, setRelation] = useState(fixedRelation ?? '')
	const [subjectKey, setSubjectKey] = useState('')
	const [who, setWho] = useState<Labelled | null>(null)
	const [until, setUntil] = useState('')
	const [now] = useState(() => new Date().toISOString().slice(0, 16))
	const grant = useAccessMutation(
		(input: RelationshipInput) => accessApi.grant(input),
		() => copy.grants.granted,
	)

	if (!model.data) return null
	const data = model.data
	const types = object ? [object.type] : typesFor(data, fixedSubject)
	const relations = objectType ? relationsFor(data, objectType, fixedSubject) : []
	const chosenRelation = relations.find((item) => item.name === relation)
	const subjectOptions = (chosenRelation?.subjects ?? []).map(parseSubject)
	const option = subjectOptions.find((item) => item.key === subjectKey)
	const objectId = object?.id ?? (objectType === 'platform' ? data.platformId : target?.id)
	const subjectId = fixedSubject?.id ?? (option?.wildcard ? '*' : who?.id)
	const ready = Boolean(
		objectType && objectId && relation && (fixedSubject || option) && subjectId,
	)

	return (
		<form
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				if (!objectId || !subjectId) return
				grant.mutate(
					{
						objectType,
						objectId,
						relation,
						subjectType: fixedSubject?.type ?? option?.type ?? '',
						subjectId,
						subjectRelation: fixedSubject?.relation ?? option?.relation ?? '',
						expiresAt: until ? new Date(until) : null,
					},
					{ onSuccess: onDone },
				)
			}}
		>
			<div className="grid gap-3 sm:grid-cols-2">
				{!object && (
					<div className="flex flex-col gap-1.5 text-sm">
						<span id={`${ids}-type`}>{copy.grants.objectType}</span>
						<Select
							aria-label={copy.grants.objectType}
							value={objectType}
							placeholder={copy.grants.objectType}
							onValueChange={(value) => {
								setObjectType(value)
								setTarget(null)
								setRelation(fixedRelation ?? '')
								setSubjectKey('')
								setWho(null)
							}}
						>
							{types.map((type) => (
								<option key={type} value={type}>
									{words(type)}
								</option>
							))}
						</Select>
					</div>
				)}
				{!object && objectType && objectType !== 'platform' && (
					<div className="flex flex-col gap-1.5 text-sm">
						<span>{copy.grants.object}</span>
						<EntityPicker
							type={objectType}
							value={target}
							label={copy.grants.object}
							onChange={setTarget}
						/>
					</div>
				)}
				{!fixedRelation && objectType && (
					<div className="flex flex-col gap-1.5 text-sm">
						<span>{copy.grants.relation}</span>
						<Select
							aria-label={copy.grants.relation}
							value={relation}
							placeholder={copy.grants.relation}
							onValueChange={(value) => {
								setRelation(value)
								setSubjectKey('')
								setWho(null)
							}}
						>
							{relations.map((item) => (
								<option key={item.name} value={item.name}>
									{words(item.name)}
								</option>
							))}
						</Select>
					</div>
				)}
				{!fixedSubject && chosenRelation && (
					<div className="flex flex-col gap-1.5 text-sm">
						<span>{copy.grants.subjectType}</span>
						<Select
							aria-label={copy.grants.subjectType}
							value={subjectKey}
							placeholder={copy.grants.subjectType}
							onValueChange={(value) => {
								setSubjectKey(value)
								setWho(null)
							}}
						>
							{subjectOptions.map((item) => (
								<option key={item.key} value={item.key}>
									{item.wildcard
										? copy.grants.everyone
										: item.relation
											? `${words(item.relation)} · ${words(item.type)}`
											: words(item.type)}
								</option>
							))}
						</Select>
					</div>
				)}
				{!fixedSubject && option && !option.wildcard && (
					<div className="flex flex-col gap-1.5 text-sm">
						<span>{copy.grants.subject}</span>
						<EntityPicker
							type={option.type}
							value={who}
							label={copy.grants.subject}
							onChange={setWho}
						/>
					</div>
				)}
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.grants.expires}
					<Input
						type="datetime-local"
						value={until}
						min={now}
						onChange={(event) => setUntil(event.target.value)}
					/>
				</label>
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={!ready || grant.isPending}>
					{copy.grants.grant}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onDone}>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}
