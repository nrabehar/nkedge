import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

import { http } from '$api/http-client'

import type { StepKey } from './steps'

const some = z.array(z.unknown())

const READERS: Record<StepKey, () => Promise<boolean>> = {
	chart: async () => {
		const { documents } = await http.get('/v1/workspace', {
			schema: z.object({ documents: z.array(z.object({ key: z.string() })) }),
		})
		return documents.some(({ key }) => key === 'chart.workspace')
	},
	alert: async () => {
		const alerts = await http.get('/v1/alerts', {
			schema: z.array(z.object({ instrumentId: z.string().nullable() })),
		})
		return alerts.some(({ instrumentId }) => instrumentId !== null)
	},
	channel: async () => {
		const channels = await http.get('/v1/notification-channels', { schema: some })
		return channels.length > 0
	},
	copies: async () => {
		const { backups, problems } = await http.get('/v1/operations', {
			schema: z.object({
				backups: z.array(z.object({ available: z.boolean() })),
				problems: z.array(z.object({ code: z.string() })),
			}),
		})
		return (
			backups.some(({ available }) => available) &&
			!problems.some(({ code }) => code.startsWith('backup_'))
		)
	},
	senders: async () => {
		const { email, telegram } = await http.get('/v1/notification-admin/senders', {
			schema: z.object({ email: z.unknown(), telegram: z.unknown() }),
		})
		return Boolean(email) || Boolean(telegram)
	},
	people: async () => {
		const [users, invitations] = await Promise.all([
			http.get('/v1/admin/users', { schema: some }),
			http.get('/v1/admin/invitations', { schema: some }),
		])
		return users.length > 1 || invitations.length > 0
	},
}

export const factQuery = (key: StepKey) =>
	queryOptions({ queryKey: ['guide', key], queryFn: READERS[key], retry: false })
