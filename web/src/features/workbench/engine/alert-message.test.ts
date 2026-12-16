import { describe, expect, it } from 'vitest'

import { formatMessage } from './alert-message'

const values = {
	symbol: 'EURUSD',
	interval: '1H',
	time: '2026-12-16 10:00',
	level: '1.09500',
	text: 'Price crossed up through 1.09500',
}

describe('formatMessage', () => {
	it('fills every known placeholder', () => {
		expect(formatMessage('{{symbol}} {{interval}} at {{level}} ({{time}})', values)).toBe(
			'EURUSD 1H at 1.09500 (2026-12-16 10:00)',
		)
	})
	it('tolerates spaces and repeated placeholders', () => {
		expect(formatMessage('{{ symbol }}/{{symbol}}', values)).toBe('EURUSD/EURUSD')
	})
	it('keeps unknown placeholders and plain text untouched', () => {
		expect(formatMessage('{{other}} done', values)).toBe('{{other}} done')
	})
	it('can embed the default text', () => {
		expect(formatMessage('ALERT: {{text}}', values)).toBe(
			'ALERT: Price crossed up through 1.09500',
		)
	})
})
