import { kindName, roleName } from './plain-access'

export const describeGrant = (grant: { objectType: string; relation: string }): string => {
	const role = roleName(grant.objectType, grant.relation)
	return grant.objectType === 'platform' ? role : `${kindName(grant.objectType)}: ${role}`
}
