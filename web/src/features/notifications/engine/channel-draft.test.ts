import { expect, it } from 'vitest'

import { addressError, EMPTY_CHANNEL, inputOf, isCode } from './channel-draft'

it('accepts only an address the kind can use', () => {
	expect(addressError({ ...EMPTY_CHANNEL, kind: 'email', address: 'me' })).toBe('email')
	expect(
		addressError({ ...EMPTY_CHANNEL, kind: 'discord', url: 'https://example.com/hook' }),
	).toBe('discord')
	expect(inputOf({ ...EMPTY_CHANNEL, kind: 'webhook', url: ' https://example.com/a ' })).toEqual({
		kind: 'webhook',
		url: 'https://example.com/a',
	})
})

it('waits for the device and for the Telegram chat', () => {
	expect(inputOf({ ...EMPTY_CHANNEL, kind: 'push' })).toBeUndefined()
	expect(inputOf({ ...EMPTY_CHANNEL, kind: 'telegram' })).toBeUndefined()
})

it('knows a code', () => {
	expect(isCode(' 123456 ')).toBe(true)
	expect(isCode('12345')).toBe(false)
})
