import type { AdminSource } from '../api/admin-api'
import { secretNameOf } from './provider-fields'

export const secretUsers = (sources: readonly AdminSource[]): Map<string, AdminSource[]> => {
	const users = new Map<string, AdminSource[]>()
	for (const source of sources) {
		const names = new Set(
			Object.values(source.config).flatMap((value) => {
				const name = secretNameOf(value)
				return name === undefined ? [] : [name]
			}),
		)
		for (const name of names) users.set(name, [...(users.get(name) ?? []), source])
	}
	return users
}

export type SetupStepId = 'secrets' | 'source' | 'instruments' | 'collection' | 'library'

export type SetupStep = { id: SetupStepId; done: boolean }

export type SetupFacts = {
	secrets: number
	sources: number
	instruments: number
	targets: number
	scripts: number
}

export const setupSteps = (facts: SetupFacts): SetupStep[] => [
	{ id: 'secrets', done: facts.secrets > 0 },
	{ id: 'source', done: facts.sources > 0 },
	{ id: 'instruments', done: facts.instruments > 0 },
	{ id: 'collection', done: facts.targets > 0 },
	{ id: 'library', done: facts.scripts > 0 },
]
