import { describe, expect, it } from 'vitest'

import type { AlertRule } from './alert-schema'
import {
	addAlert,
	applyEvaluation,
	clearAlertLog,
	LOG_LIMIT,
	removeAlert,
	restartAlert,
	saveAlert,
	setAlertOptions,
	updateAlert,
} from './alert-state'
import { DEFAULT_STATE, deleteScript, parseState, saveScript } from './workbench-state'

const rule = (change: Partial<AlertRule> = {}): AlertRule => ({
	id: 'a',
	name: 'Level',
	instrumentId: 'i',
	symbol: 'EURUSD',
	resolution: 'H1',
	price: 'bid',
	condition: { kind: 'price', level: 1.1, direction: 'crossing' },
	trigger: 'perBar',
	message: '',
	enabled: true,
	createdAt: 1,
	seen: 5,
	reference: 1,
	firedBar: undefined,
	fired: 0,
	...change,
})

const context = (id = 'x') => ({
	describe: () => 'fired',
	now: 99,
	newId: () => id,
})

describe('alert state', () => {
	it('adds, updates and removes alerts', () => {
		let state = addAlert(DEFAULT_STATE, rule())
		state = updateAlert(state, 'a', { enabled: false })
		expect(state.alerts[0]?.enabled).toBe(false)
		expect(removeAlert(state, 'a').alerts).toEqual([])
	})

	it('saves a new alert armed from scratch and edits an existing one in place', () => {
		const draft = {
			name: 'N',
			instrumentId: 'i',
			symbol: 'EURUSD',
			resolution: 'H1',
			price: 'bid',
			condition: { kind: 'price', level: 2, direction: 'up' },
			trigger: 'once',
			message: 'Hit {{level}}',
		} as const
		const created = saveAlert(DEFAULT_STATE, draft, undefined, 'new')
		expect(created.alerts[0]).toMatchObject({
			id: 'new',
			message: 'Hit {{level}}',
			enabled: true,
			fired: 0,
			seen: undefined,
		})
		const touched = updateAlert(created, 'new', { fired: 3, seen: 9, enabled: false })
		const edited = saveAlert(touched, { ...draft, name: 'M' }, 'new', 'unused')
		expect(edited.alerts).toHaveLength(1)
		expect(edited.alerts[0]).toMatchObject({
			id: 'new',
			name: 'M',
			enabled: true,
			fired: 3,
			seen: undefined,
		})
	})

	it('restarts a stopped alert from a clean cursor', () => {
		const state = restartAlert(
			addAlert(DEFAULT_STATE, rule({ enabled: false, fired: 1, firedBar: 7 })),
			'a',
		)
		expect(state.alerts[0]).toMatchObject({
			enabled: true,
			seen: undefined,
			reference: undefined,
			firedBar: undefined,
			fired: 1,
		})
	})

	it('records fires in the log, newest first, and moves the cursor', () => {
		const state = addAlert(DEFAULT_STATE, rule())
		const next = applyEvaluation(
			state,
			'a',
			{
				fires: [
					{ barTime: 10, text: undefined, direction: 'up' },
					{ barTime: 20, text: undefined, direction: 'down' },
				],
				cursor: { seen: 20, reference: 1.2, firedBar: 20 },
				disable: false,
			},
			context(),
		)
		expect(next.alerts[0]).toMatchObject({ seen: 20, reference: 1.2, firedBar: 20, fired: 2 })
		expect(next.alertLog.map((entry) => entry.barTime)).toEqual([20, 10])
		expect(next.alertLog[0]).toMatchObject({
			ruleId: 'a',
			name: 'Level',
			symbol: 'EURUSD',
			firedAt: 99,
			message: 'fired',
		})
	})

	it('pauses an alert that must fire only once', () => {
		const state = addAlert(DEFAULT_STATE, rule({ trigger: 'once' }))
		const next = applyEvaluation(
			state,
			'a',
			{
				fires: [{ barTime: 10, text: 'x', direction: undefined }],
				cursor: { seen: 10, reference: 1, firedBar: 10 },
				disable: true,
			},
			context(),
		)
		expect(next.alerts[0]?.enabled).toBe(false)
	})

	it('keeps the log bounded and can clear it', () => {
		let state = addAlert(DEFAULT_STATE, rule())
		for (let index = 0; index < LOG_LIMIT + 10; index += 1) {
			state = applyEvaluation(
				state,
				'a',
				{
					fires: [{ barTime: index, text: 't', direction: undefined }],
					cursor: { seen: index, reference: 1, firedBar: undefined },
					disable: false,
				},
				context(String(index)),
			)
		}
		expect(state.alertLog).toHaveLength(LOG_LIMIT)
		expect(clearAlertLog(state).alertLog).toEqual([])
	})

	it('ignores an evaluation for an alert that no longer exists', () => {
		const evaluation = {
			fires: [],
			cursor: { seen: 1, reference: 1, firedBar: 1 },
			disable: false,
		}
		expect(applyEvaluation(DEFAULT_STATE, 'gone', evaluation, context())).toBe(DEFAULT_STATE)
	})

	it('sets the notification options', () => {
		expect(setAlertOptions(DEFAULT_STATE, { notify: true }).alertOptions).toEqual({
			sound: true,
			notify: true,
		})
	})

	it('drops the alerts of a deleted script', () => {
		const script = {
			kind: 'script',
			scriptId: 's',
			source: 'alerts',
			title: undefined,
			params: {},
		} as const
		let state = saveScript(DEFAULT_STATE, { id: 's', name: 'S', source: 'x' })
		state = addAlert(addAlert(state, rule({ id: 'p' })), rule({ id: 's1', condition: script }))
		expect(deleteScript(state, 's').alerts.map((item) => item.id)).toEqual(['p'])
	})

	it('reads a state saved before alerts existed', () => {
		const old = Object.fromEntries(
			Object.entries(DEFAULT_STATE).filter(
				([key]) => key !== 'alerts' && key !== 'alertLog' && key !== 'alertOptions',
			),
		)
		const parsed = parseState({
			...old,
			panels: { watchlist: true, editor: false, tester: false },
		})
		expect(parsed.alerts).toEqual([])
		expect(parsed.panels.alerts).toBe(false)
		expect(parsed.alertOptions).toEqual({ sound: true, notify: false })
	})

	it('round-trips alerts through storage', () => {
		const state = addAlert(DEFAULT_STATE, rule())
		expect(parseState(JSON.parse(JSON.stringify(state)))).toEqual(state)
	})
})

describe('alert messages', () => {
	it('parses stored alerts written before messages existed', () => {
		const { message: _unused, ...legacy } = rule()
		const parsed = parseState({ ...DEFAULT_STATE, alerts: [legacy] })
		expect(parsed.alerts[0]?.message).toBe('')
	})
})
