import { IconPlus } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { AdminHeader, AdminLoading, AdminSection } from '#/admin/components/admin-header'
import { useCan } from '#/auth'
import { words } from '#/auth/engine/describe-grant'
import { useAccessModel } from '#/auth/hooks/use-model'
import { Button } from '@ui/button'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { accessApi, type Labelled } from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { grantableRelations, grantableTypes, permissionsOf, subjectTypes } from '../engine/model'
import { accessErrorMessage, useAccessQuery } from '../hooks/use-access'
import { EntityPicker } from './entity-picker'
import { ExpandTree, ExplainTree } from './explain-tree'
import { GrantForm } from './grant-form'
import { GrantList } from './grant-list'

const ANY = ''

const ObjectChooser = ({
	type,
	value,
	onChange,
}: {
	type: string
	value: Labelled | null
	onChange: (value: Labelled | null) => void
}) =>
	type === 'platform' ? null : (
		<EntityPicker type={type} value={value} label={copy.grants.object} onChange={onChange} />
	)

const ExplainTool = () => {
	const model = useAccessModel()
	const [subjectType, setSubjectType] = useState('user')
	const [subject, setSubject] = useState<Labelled | null>(null)
	const [objectType, setObjectType] = useState('platform')
	const [object, setObject] = useState<Labelled | null>(null)
	const [permission, setPermission] = useState('')
	const explain = useMutation({
		mutationFn: accessApi.explain,
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
	if (!model.data) return null
	const data = model.data
	const objectId = objectType === 'platform' ? data.platformId : object?.id

	return (
		<AdminSection title={copy.permissions.explain}>
			<p className="text-sm text-muted-foreground">{copy.permissions.explainHint}</p>
			<form
				className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
				onSubmit={(event) => {
					event.preventDefault()
					if (subject && objectId && permission) {
						explain.mutate({
							subjectType,
							subjectId: subject.id,
							objectType,
							objectId,
							permission,
						})
					}
				}}
			>
				<Select
					aria-label={copy.grants.subjectType}
					value={subjectType}
					onValueChange={(value) => {
						setSubjectType(value)
						setSubject(null)
					}}
				>
					{subjectTypes(data).map((type) => (
						<option key={type} value={type}>
							{words(type)}
						</option>
					))}
				</Select>
				<EntityPicker
					type={subjectType}
					value={subject}
					label={copy.grants.subject}
					onChange={setSubject}
				/>
				<Select
					aria-label={copy.grants.objectType}
					value={objectType}
					onValueChange={(value) => {
						setObjectType(value)
						setObject(null)
						setPermission('')
					}}
				>
					{data.definitions
						.filter((definition) => definition.permissions.length > 0)
						.map((definition) => (
							<option key={definition.name} value={definition.name}>
								{words(definition.name)}
							</option>
						))}
				</Select>
				<ObjectChooser type={objectType} value={object} onChange={setObject} />
				<Select
					aria-label={copy.permissions.permission}
					value={permission}
					placeholder={copy.permissions.permission}
					onValueChange={setPermission}
				>
					{permissionsOf(data, objectType).map((item) => (
						<option key={item} value={item}>
							{words(item)}
						</option>
					))}
				</Select>
				<div>
					<Button
						type="submit"
						size="sm"
						disabled={!subject || !objectId || !permission || explain.isPending}
					>
						{copy.permissions.check}
					</Button>
				</div>
			</form>
			{explain.data && (
				<div className="flex flex-col gap-2 rounded-lg border p-4">
					<p
						className={
							explain.data.allowed
								? 'text-sm font-medium text-up'
								: 'text-sm font-medium text-destructive'
						}
					>
						{explain.data.allowed ? copy.permissions.allowed : copy.permissions.denied}
					</p>
					<ul className="flex flex-col gap-1">
						<ExplainTree node={explain.data} />
					</ul>
				</div>
			)}
		</AdminSection>
	)
}

const ExpandTool = () => {
	const model = useAccessModel()
	const [objectType, setObjectType] = useState('platform')
	const [object, setObject] = useState<Labelled | null>(null)
	const [permission, setPermission] = useState('')
	const expand = useMutation({
		mutationFn: (args: { type: string; id: string; permission: string }) =>
			accessApi.expand(args.type, args.id, args.permission),
		onError: (error) => toast.error(accessErrorMessage(error)),
	})
	if (!model.data) return null
	const data = model.data
	const objectId = objectType === 'platform' ? data.platformId : object?.id

	return (
		<AdminSection title={copy.permissions.expand}>
			<p className="text-sm text-muted-foreground">{copy.permissions.expandHint}</p>
			<form
				className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
				onSubmit={(event) => {
					event.preventDefault()
					if (objectId && permission)
						expand.mutate({ type: objectType, id: objectId, permission })
				}}
			>
				<Select
					aria-label={copy.grants.objectType}
					value={objectType}
					onValueChange={(value) => {
						setObjectType(value)
						setObject(null)
						setPermission('')
					}}
				>
					{data.definitions
						.filter((definition) => definition.permissions.length > 0)
						.map((definition) => (
							<option key={definition.name} value={definition.name}>
								{words(definition.name)}
							</option>
						))}
				</Select>
				<ObjectChooser type={objectType} value={object} onChange={setObject} />
				<Select
					aria-label={copy.permissions.permission}
					value={permission}
					placeholder={copy.permissions.permission}
					onValueChange={setPermission}
				>
					{permissionsOf(data, objectType).map((item) => (
						<option key={item} value={item}>
							{words(item)}
						</option>
					))}
				</Select>
				<div>
					<Button
						type="submit"
						size="sm"
						disabled={!objectId || !permission || expand.isPending}
					>
						{copy.permissions.run}
					</Button>
				</div>
			</form>
			{expand.data && (
				<ul className="flex flex-col gap-1 rounded-lg border p-4">
					<ExpandTree node={expand.data} />
				</ul>
			)}
		</AdminSection>
	)
}

export const PermissionsPage = () => {
	const model = useAccessModel()
	const canAudit = useCan('view_audit')
	const [granting, setGranting] = useState(false)
	const [objectType, setObjectType] = useState(ANY)
	const [relation, setRelation] = useState(ANY)
	const [subjectType, setSubjectType] = useState(ANY)
	const filter = {
		objectType: objectType || undefined,
		relation: relation || undefined,
		subjectType: subjectType || undefined,
	}
	const rows = useAccessQuery(['relationships', 'browse', filter], () =>
		accessApi.relationships(filter),
	)
	const data = model.data

	return (
		<>
			<AdminHeader
				title={copy.permissions.title}
				description={copy.permissions.description}
				actions={
					!granting && (
						<Button size="sm" onClick={() => setGranting(true)}>
							<IconPlus aria-hidden="true" />
							{copy.grants.add}
						</Button>
					)
				}
			/>
			{granting && <GrantForm onDone={() => setGranting(false)} />}
			{data && (
				<div className="flex flex-wrap gap-2">
					<Select
						aria-label={copy.permissions.objectType}
						value={objectType}
						className="w-48"
						onValueChange={(value) => {
							setObjectType(value)
							setRelation(ANY)
						}}
					>
						<option
							value={ANY}
						>{`${copy.permissions.objectType}: ${copy.permissions.any}`}</option>
						{grantableTypes(data).map((type) => (
							<option key={type} value={type}>
								{words(type)}
							</option>
						))}
					</Select>
					<Select
						aria-label={copy.permissions.relation}
						value={relation}
						className="w-48"
						disabled={!objectType}
						onValueChange={setRelation}
					>
						<option
							value={ANY}
						>{`${copy.permissions.relation}: ${copy.permissions.any}`}</option>
						{(objectType ? grantableRelations(data, objectType) : []).map((item) => (
							<option key={item.name} value={item.name}>
								{words(item.name)}
							</option>
						))}
					</Select>
					<Select
						aria-label={copy.permissions.subjectType}
						value={subjectType}
						className="w-48"
						onValueChange={setSubjectType}
					>
						<option
							value={ANY}
						>{`${copy.permissions.subjectType}: ${copy.permissions.any}`}</option>
						{subjectTypes(data).map((type) => (
							<option key={type} value={type}>
								{words(type)}
							</option>
						))}
					</Select>
				</div>
			)}
			{rows.isPending ? <AdminLoading /> : <GrantList rows={rows.data ?? []} />}
			{canAudit && <ExplainTool />}
			{canAudit && <ExpandTool />}
		</>
	)
}
