export const GUIDE_LISTS = ['owner', 'member'] as const
export type GuideList = (typeof GUIDE_LISTS)[number]

export type StepKey = 'chart' | 'alert' | 'channel' | 'copies' | 'senders' | 'people'

export type GuideFacts = Partial<Record<StepKey, boolean>>
export type GuideStep = { key: StepKey; done: boolean }
export type Guide = { list: GuideList; steps: GuideStep[] }

const STEPS: Record<GuideList, readonly StepKey[]> = {
	owner: ['copies', 'senders', 'people'],
	member: ['chart', 'alert', 'channel'],
}

const PERMISSIONS: Partial<Record<StepKey, string>> = {
	chart: 'use_market',
	alert: 'use_market',
	copies: 'administer_platform',
	senders: 'manage_integrations',
	people: 'manage_access',
}

export const stepsAllowed = (list: GuideList, permissions: readonly string[]): StepKey[] =>
	STEPS[list].filter((key) => {
		const permission = PERMISSIONS[key]
		return !permission || permissions.includes(permission)
	})

export const guideOf = (
	list: GuideList,
	facts: GuideFacts,
	permissions: readonly string[],
): Guide | undefined => {
	const steps = stepsAllowed(list, permissions).flatMap((key) => {
		const done = facts[key]
		return done === undefined ? [] : [{ key, done }]
	})
	return steps.some((step) => !step.done) ? { list, steps } : undefined
}
