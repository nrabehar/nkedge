import type { AiProvider } from '../api/ai-api'

export type ProviderStatus = 'off' | 'cooling' | 'failing' | 'unstable' | 'ready' | 'unused'

const MIN_SAMPLE = 4

export const providerStatus = (provider: AiProvider, now: number): ProviderStatus => {
	if (!provider.enabled) return 'off'
	if (provider.cooldownUntil && Date.parse(provider.cooldownUntil) > now) return 'cooling'
	if (provider.lastError) return 'failing'
	const { calls, failures } = provider.usage
	if (calls >= MIN_SAMPLE && failures * 2 >= calls) return 'unstable'
	return calls === 0 ? 'unused' : 'ready'
}
