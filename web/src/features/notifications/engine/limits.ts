import type { NumberField } from '$/number-draft'

import type { SettingNumber } from '../api/notification-admin-api'

export const LIMIT_GROUPS = {
	people: [
		{ key: 'maxAlertsPerPerson', min: 1, max: 10_000 },
		{ key: 'maxChannelsPerPerson', min: 1, max: 200 },
		{ key: 'keepNotificationsDays', min: 1, max: 3650 },
		{ key: 'testsPerHour', min: 1, max: 1000 },
	],
	noise: [
		{ key: 'pauseAfterFires', min: 2, max: 1000 },
		{ key: 'pauseWindowMinutes', min: 1, max: 1440 },
	],
	sending: [
		{ key: 'sendAttempts', min: 1, max: 12 },
		{ key: 'firstRetrySeconds', min: 1, max: 3600 },
		{ key: 'sendTimeoutSeconds', min: 2, max: 60 },
		{ key: 'tooLateMinutes', min: 1, max: 10_080 },
		{ key: 'pauseChannelAfterFailures', min: 1, max: 1000 },
	],
	scripts: [
		{ key: 'scriptBars', min: 50, max: 5000 },
		{ key: 'scriptEverySeconds', min: 2, max: 3600 },
		{ key: 'scriptTimeoutSeconds', min: 1, max: 60 },
	],
} as const satisfies Record<string, readonly NumberField<SettingNumber>[]>

export const LIMITS: readonly NumberField<SettingNumber>[] = Object.values(LIMIT_GROUPS).flat()
