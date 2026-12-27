import { IconCheck, IconX } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { actionName, kindName, roleName, useAccessModel, type AccessModel } from '#/auth'
import { Button } from '@ui/button'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { accessApi, type Labelled } from '../api/access-api'
import { accessCopy } from '../copy'
import { permissionsOf } from '../engine/model'
import { holdersOf, isPartial, reasonsOf, type RoleHeld } from '../engine/reasons'
import { accessErrorMessage, useAccessQuery } from '../hooks/use-access'
import { EntityPicker } from './entity-picker'
import { ExpandTree, ExplainTree } from './explain-tree'

const copy = accessCopy.permissions
const SUBJECTS = ['user', 'service_account'] as const

type Subject = { type: string; entity: Labelled | null }
type Action = { type: string; object: Labelled | null; permission: string }

const NO_ACTION: Action = { type: 'platform', object: null, permission: '' }

const targetOf = (model: AccessModel, action: Action): string | undefined =>
	action.type === 'platform' ? model.platformId : action.object?.id

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
	<div className="flex min-w-0 flex-col gap-1.5 text-sm">
		<span className="font-medium">{label}</span>
		{children}
	</div>
)

const ActionFields = ({
	model,
	value,
	onChange,
}: {
	model: AccessModel
	value: Action
	onChange: (value: Action) => void
}) => (
	<>
		<Field label={copy.on}>
			<Select
				aria-label={copy.on}
				value={value.type}
				onValueChange={(type) => onChange({ type, object: null, permission: '' })}
			>
				{model.definitions
					.filter((definition) => definition.permissions.length > 0)
					.map((definition) => (
						<option key={definition.name} value={definition.name}>
							{kindName(definition.name)}
						</option>
					))}
			</Select>
		</Field>
		{value.type !== 'platform' && (
			<Field label={copy.onWhich}>
				<EntityPicker
					type={value.type}
					value={value.object}
					label={copy.onWhich}
					onChange={(object) => onChange({ ...value, object })}
				/>
			</Field>
		)}
		<Field label={copy.what}>
			<Select
				aria-label={copy.what}
				value={value.permission}
				placeholder={copy.what}
				onValueChange={(permission) => onChange({ ...value, permission })}
			>
				{permissionsOf(model, value.type).map((item) => (
					<option key={item} value={item}>
						{actionName(value.type, item)}
					</option>
				))}
			</Select>
		</Field>
	</>
)

const CheckForm = ({
	hint,
	submit,
	ready,
	pending,
	onSubmit,
	children,
}: {
	hint: string
	submit: string
	ready: boolean
	pending: boolean
	onSubmit: () => void
	children: ReactNode
}) => (
	<form
		className="flex flex-col gap-5 rounded-xl border bg-card px-6 py-5"
		onSubmit={(event) => {
			event.preventDefault()
			if (ready) onSubmit()
		}}
	>
		<p className="text-muted-foreground">{hint}</p>
		<div className="grid gap-4 sm:grid-cols-2">{children}</div>
		<Button type="submit" className="self-start" disabled={!ready || pending}>
			{submit}
		</Button>
	</form>
)

const rolesText = (roles: readonly RoleHeld[]): string =>
	roles.map((role) => `“${roleName(role.objectType, role.relation)}”`).join(', ')

const TechnicalPath = ({ children }: { children: ReactNode }) => (
	<details className="border-t pt-4">
		<summary className="w-fit cursor-pointer rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
			{copy.path}
		</summary>
		<ul className="flex flex-col gap-1 pt-3">{children}</ul>
	</details>
)

export const CheckPerson = () => {
	const model = useAccessModel()
	const [subject, setSubject] = useState<Subject>({ type: 'user', entity: null })
	const [action, setAction] = useState<Action>(NO_ACTION)
	const explain = useMutation({
		mutationFn: accessApi.explain,
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
	if (!model.data) return null
	const objectId = targetOf(model.data, action)
	const { entity } = subject
	const result = explain.data
	const reasons = result ? reasonsOf(result) : []

	return (
		<>
			<CheckForm
				hint={copy.whyHint}
				submit={copy.check}
				ready={Boolean(entity && objectId && action.permission)}
				pending={explain.isPending}
				onSubmit={() => {
					if (!entity || !objectId) return
					explain.mutate({
						subjectType: subject.type,
						subjectId: entity.id,
						objectType: action.type,
						objectId,
						permission: action.permission,
					})
				}}
			>
				<Field label={copy.whoIs}>
					<Select
						aria-label={copy.whoIs}
						value={subject.type}
						onValueChange={(type) => {
							setSubject({ type, entity: null })
							explain.reset()
						}}
					>
						{SUBJECTS.map((type) => (
							<option key={type} value={type}>
								{kindName(type)}
							</option>
						))}
					</Select>
				</Field>
				<Field label={copy.who}>
					<EntityPicker
						type={subject.type}
						value={entity}
						label={copy.who}
						onChange={(next) => {
							setSubject({ ...subject, entity: next })
							explain.reset()
						}}
					/>
				</Field>
				<ActionFields
					model={model.data}
					value={action}
					onChange={(next) => {
						setAction(next)
						explain.reset()
					}}
				/>
			</CheckForm>
			{result && entity && (
				<section
					aria-live="polite"
					className="flex flex-col gap-4 rounded-xl border bg-card px-6 py-5"
				>
					<div className="flex items-start gap-3">
						{result.allowed ? (
							<IconCheck aria-hidden="true" className="mt-0.5 size-6 text-up" />
						) : (
							<IconX aria-hidden="true" className="mt-0.5 size-6 text-destructive" />
						)}
						<div className="flex flex-col gap-1">
							<h2 className="text-lg font-semibold">
								{(result.allowed ? copy.allowed : copy.denied)(entity.label)}
							</h2>
							<p className="text-muted-foreground">
								{reasons.length > 0
									? `${copy.reason} ${rolesText(reasons)}`
									: !result.allowed && copy.deniedHint}
							</p>
						</div>
					</div>
					<TechnicalPath>
						<ExplainTree node={result} />
					</TechnicalPath>
				</section>
			)}
		</>
	)
}

export const CheckAction = () => {
	const model = useAccessModel()
	const [action, setAction] = useState<Action>(NO_ACTION)
	const known = useAccessQuery(['relationships', 'browse', {}], () => accessApi.relationships({}))
	const expand = useMutation({
		mutationFn: (args: { type: string; id: string; permission: string }) =>
			accessApi.expand(args.type, args.id, args.permission),
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
	if (!model.data) return null
	const objectId = targetOf(model.data, action)
	const holders = expand.data ? holdersOf(expand.data) : []
	const names = new Map(
		(known.data ?? []).map((row) => [`${row.subjectType}:${row.subjectId}`, row.subjectLabel]),
	)
	const nameOf = (subject: string): string => {
		const [key = subject, relation] = subject.split('#')
		if (key.endsWith(':*')) return accessCopy.grants.everyone
		const name = names.get(key) ?? key
		return relation ? `${name} (${kindName(key.split(':')[0] ?? '')})` : name
	}

	return (
		<>
			<CheckForm
				hint={copy.whoHint}
				submit={copy.show}
				ready={Boolean(objectId && action.permission)}
				pending={expand.isPending}
				onSubmit={() => {
					if (objectId) {
						expand.mutate({
							type: action.type,
							id: objectId,
							permission: action.permission,
						})
					}
				}}
			>
				<ActionFields
					model={model.data}
					value={action}
					onChange={(next) => {
						setAction(next)
						expand.reset()
					}}
				/>
			</CheckForm>
			{expand.data && (
				<section
					aria-live="polite"
					className="flex flex-col gap-4 rounded-xl border bg-card px-6 py-5"
				>
					{holders.length === 0 ? (
						<p>{copy.nobody}</p>
					) : (
						<ul className="divide-y">
							{holders.map((holder) => (
								<li
									key={holder.subject}
									className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 first:pt-0"
								>
									<span className="font-medium">{nameOf(holder.subject)}</span>
									<span className="text-muted-foreground">
										{rolesText(holder.roles)}
									</span>
								</li>
							))}
						</ul>
					)}
					{isPartial(expand.data) && (
						<p className="text-sm text-warning">{copy.truncated}</p>
					)}
					<TechnicalPath>
						<ExpandTree node={expand.data} />
					</TechnicalPath>
				</section>
			)}
		</>
	)
}
