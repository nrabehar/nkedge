import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { showsFilters } from '$/listing'
import { kindName, useAccessModel, useCan } from '#/auth'
import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, PageTabs, pageTab } from '@ui/page-layout'
import { Select } from '@ui/select'

import { accessApi } from '../api/access-api'
import { accessCopy } from '../copy'
import { grantableTypes, subjectTypes } from '../engine/model'
import { PERMISSION_TABS, type PermissionTab } from '../engine/permission-tab'
import { useAccessQuery } from '../hooks/use-access'
import { CheckAction, CheckPerson } from './access-check'
import { GrantForm } from './grant-form'
import { GrantList } from './grant-list'

const copy = accessCopy.permissions
const ANY = ''

const GivenSection = () => {
	const model = useAccessModel()
	const [objectType, setObjectType] = useState(ANY)
	const [subjectType, setSubjectType] = useState(ANY)
	const filter = {
		objectType: objectType || undefined,
		subjectType: subjectType || undefined,
	}
	const rows = useAccessQuery(['relationships', 'browse', filter], () =>
		accessApi.relationships(filter),
	)
	const list = rows.data ?? []
	const filtering = objectType !== ANY || subjectType !== ANY

	if (rows.isPending) return <PageLoading />
	if (rows.isError) return <PageNotice>{accessCopy.errors.generic}</PageNotice>
	return (
		<>
			{model.data && showsFilters(list.length, filtering) && (
				<div className="flex flex-wrap items-end gap-4">
					<div className="flex w-56 flex-col gap-1.5 text-sm text-muted-foreground">
						{copy.filterKind}
						<Select
							aria-label={copy.filterKind}
							value={objectType}
							onValueChange={setObjectType}
						>
							<option value={ANY}>{copy.everything}</option>
							{grantableTypes(model.data).map((type) => (
								<option key={type} value={type}>
									{kindName(type)}
								</option>
							))}
						</Select>
					</div>
					<div className="flex w-56 flex-col gap-1.5 text-sm text-muted-foreground">
						{copy.filterWho}
						<Select
							aria-label={copy.filterWho}
							value={subjectType}
							onValueChange={setSubjectType}
						>
							<option value={ANY}>{copy.everyone}</option>
							{subjectTypes(model.data).map((type) => (
								<option key={type} value={type}>
									{kindName(type)}
								</option>
							))}
						</Select>
					</div>
				</div>
			)}
			{list.length > 0 && <GrantList rows={list} />}
			{list.length === 0 &&
				(filtering ? (
					<PageNotice
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => {
									setObjectType(ANY)
									setSubjectType(ANY)
								}}
							>
								{copy.showAll}
							</Button>
						}
					>
						{copy.noMatch}
					</PageNotice>
				) : (
					<PageNotice title={copy.emptyTitle}>{copy.empty}</PageNotice>
				))}
		</>
	)
}

export const PermissionsPage = ({ tab }: { tab: PermissionTab }) => {
	const canAudit = useCan('view_audit')
	const [granting, setGranting] = useState(false)
	const shown = canAudit ? tab : 'given'

	return (
		<>
			<PageHeader
				title={copy.title}
				description={copy.description}
				actions={
					<Button size="sm" onClick={() => setGranting(true)}>
						<IconPlus aria-hidden="true" />
						{accessCopy.grants.add}
					</Button>
				}
			/>
			{granting && <GrantForm onDone={() => setGranting(false)} />}
			{canAudit && (
				<PageTabs label={copy.title}>
					{PERMISSION_TABS.map((item) => (
						<Link
							key={item}
							to="/admin/access/permissions"
							search={{ tab: item }}
							aria-current={item === shown ? 'page' : undefined}
							className={pageTab(item === shown)}
						>
							{copy.tabs[item]}
						</Link>
					))}
				</PageTabs>
			)}
			{shown === 'given' && <GivenSection />}
			{shown === 'why' && <CheckPerson />}
			{shown === 'who' && <CheckAction />}
		</>
	)
}
