import { expect, it } from 'vitest'

import type { Notification } from '../api/notifications-api'

import { withArrival, withRead, type InboxData } from './inbox-cache'

const item = (id: string, patch: Partial<Notification> = {}): Notification => ({
	id,
	type: 'price',
	title: id,
	body: '',
	link: null,
	urgent: false,
	alertId: null,
	createdAt: '2026-12-27T10:00:00.000Z',
	readAt: null,
	...patch,
})
const data = (...items: Notification[]): InboxData => ({
	pages: [{ items, unread: items.length, next: null }],
	pageParams: [undefined],
})

it('puts an arrival on top once, and counts it even when filtered out', () => {
	const next = withArrival(data(item('a')), {}, item('b'))
	expect(next.pages[0]?.items.map((one) => one.id)).toEqual(['b', 'a'])
	expect(withArrival(next, {}, item('b'))).toBe(next)
	const filtered = withArrival(data(), { type: 'signal' }, item('b'))
	expect(filtered.pages[0]).toMatchObject({ items: [], unread: 1 })
})

it('marks as read and back without a round trip', () => {
	const read = withRead(data(item('a'), item('b')), new Set(['a']), 'now')
	expect(read.pages[0]).toMatchObject({ unread: 1 })
	expect(withRead(read, new Set(['a']), null).pages[0]).toMatchObject({ unread: 2 })
	expect(withRead(data(item('a')), 'all', 'now').pages[0]?.unread).toBe(0)
})
