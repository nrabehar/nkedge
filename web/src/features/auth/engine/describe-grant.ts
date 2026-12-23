export const words = (value: string): string => value.replaceAll('_', ' ')

export const describeGrant = (grant: { objectType: string; relation: string }): string =>
	grant.objectType === 'platform'
		? words(grant.relation)
		: `${words(grant.relation)} · ${words(grant.objectType)}`
