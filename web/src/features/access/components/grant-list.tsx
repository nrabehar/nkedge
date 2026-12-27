import { ConfirmButton } from '@ui/confirm-button'
import { type LabelledRelationship, formatMoment, kindName, roleName } from '#/auth'
import { PageNotice } from '@ui/page-layout'

import { accessApi } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { useAccessMutation } from '../hooks/use-access'

const subjectText = (row: LabelledRelationship): string => {
	if (row.subjectId === '*') return copy.grants.everyone
	const name = row.subjectLabel ?? row.subjectId
	return row.subjectRelation ? `${name} (${kindName(row.subjectType)})` : name
}

const objectText = (row: LabelledRelationship): string =>
	row.objectType === 'platform'
		? kindName(row.objectType)
		: `${kindName(row.objectType)}: ${row.objectLabel ?? row.objectId}`

export const GrantList = ({
	rows,
	showObject = true,
	showSubject = true,
}: {
	rows: LabelledRelationship[]
	showObject?: boolean
	showSubject?: boolean
}) => {
	const revoke = useAccessMutation(
		(row: LabelledRelationship) =>
			accessApi.revoke({
				objectType: row.objectType,
				objectId: row.objectId,
				relation: row.relation,
				subjectType: row.subjectType,
				subjectId: row.subjectId,
				subjectRelation: row.subjectRelation,
			}),
		() => copy.common.revoked,
	)

	if (rows.length === 0) {
		return <PageNotice>{copy.grants.empty}</PageNotice>
	}

	return (
		<div className="relative overflow-x-auto">
			<table className="w-full min-w-[36rem] border-b text-sm">
				<thead>
					<tr className="text-left text-xs text-muted-foreground">
						<th scope="col" className="pr-6 pb-2 font-normal">
							{copy.grants.roleColumn}
						</th>
						{showObject && (
							<th scope="col" className="pr-6 pb-2 font-normal">
								{copy.grants.objectColumn}
							</th>
						)}
						{showSubject && (
							<th scope="col" className="pr-6 pb-2 font-normal">
								{copy.grants.subjectColumn}
							</th>
						)}
						<th scope="col" className="pr-6 pb-2 font-normal">
							{copy.grants.expiresColumn}
						</th>
						<th scope="col" className="pb-2">
							<span className="sr-only">{copy.common.actions}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.id} className="border-t">
							<th scope="row" className="py-2.5 pr-6 text-left font-medium">
								{roleName(row.objectType, row.relation)}
							</th>
							{showObject && <td className="py-2.5 pr-6">{objectText(row)}</td>}
							{showSubject && <td className="py-2.5 pr-6">{subjectText(row)}</td>}
							<td className="py-2.5 pr-6 whitespace-nowrap text-muted-foreground">
								{row.expiresAt
									? fillIn(copy.grants.ends, {
											date: formatMoment(row.expiresAt),
										})
									: copy.grants.expiresNever}
							</td>
							<td className="py-1.5 text-right">
								{row.canRevoke ? (
									<ConfirmButton
										compact
										label={`${copy.common.revoke} “${roleName(row.objectType, row.relation)}” from ${subjectText(row)}`}
										onConfirm={() => revoke.mutate(row)}
									/>
								) : (
									<span className="sr-only">{copy.grants.cannotRevoke}</span>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	)
}
