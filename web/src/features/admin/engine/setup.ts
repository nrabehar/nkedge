import { secretNameOf } from './provider-fields'

export type SecretUser = { kind: 'source' | 'ai' | 'macro'; id: string; name: string }

type ConfigHolder = { id: string; name: string; config: Record<string, string> }
type KeyHolder = { id: string; name: string; apiKey: string }

export const secretUsers = (
	sources: readonly ConfigHolder[],
	aiProviders: readonly KeyHolder[],
	macroSources: readonly ConfigHolder[],
): Map<string, SecretUser[]> => {
	const users = new Map<string, SecretUser[]>()
	const add = (secret: string, user: SecretUser) =>
		users.set(secret, [...(users.get(secret) ?? []), user])

	const addConfigured = (kind: 'source' | 'macro', holders: readonly ConfigHolder[]) => {
		for (const { id, name, config } of holders) {
			const names = new Set(
				Object.values(config).flatMap((value) => secretNameOf(value) ?? []),
			)
			for (const secret of names) add(secret, { kind, id, name })
		}
	}

	addConfigured('source', sources)
	addConfigured('macro', macroSources)
	for (const provider of aiProviders) {
		add(secretNameOf(provider.apiKey) ?? provider.apiKey, {
			kind: 'ai',
			id: provider.id,
			name: provider.name,
		})
	}
	return users
}
