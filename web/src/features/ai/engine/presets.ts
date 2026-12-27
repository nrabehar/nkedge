import type { AiKind } from '../api/ai-api'

export type Preset = {
	id: string
	name: string
	kind: AiKind
	baseUrl: string | null
	keysUrl: string | null
	requestsPerMinute: number | null
}

export const PRESETS: readonly Preset[] = [
	{
		id: 'groq',
		name: 'Groq',
		kind: 'openai',
		baseUrl: 'https://api.groq.com/openai/v1',
		keysUrl: 'https://console.groq.com/keys',
		requestsPerMinute: 30,
	},
	{
		id: 'gemini',
		name: 'Gemini',
		kind: 'gemini',
		baseUrl: null,
		keysUrl: 'https://aistudio.google.com/apikey',
		requestsPerMinute: 15,
	},
	{
		id: 'openrouter',
		name: 'OpenRouter',
		kind: 'openai',
		baseUrl: 'https://openrouter.ai/api/v1',
		keysUrl: 'https://openrouter.ai/settings/keys',
		requestsPerMinute: 20,
	},
	{
		id: 'mistral',
		name: 'Mistral',
		kind: 'openai',
		baseUrl: 'https://api.mistral.ai/v1',
		keysUrl: 'https://console.mistral.ai/api-keys',
		requestsPerMinute: 60,
	},
	{
		id: 'cerebras',
		name: 'Cerebras',
		kind: 'openai',
		baseUrl: 'https://api.cerebras.ai/v1',
		keysUrl: 'https://cloud.cerebras.ai',
		requestsPerMinute: 30,
	},
	{
		id: 'openai',
		name: 'OpenAI',
		kind: 'openai',
		baseUrl: null,
		keysUrl: 'https://platform.openai.com/api-keys',
		requestsPerMinute: null,
	},
	{
		id: 'anthropic',
		name: 'Anthropic',
		kind: 'anthropic',
		baseUrl: null,
		keysUrl: 'https://console.anthropic.com/settings/keys',
		requestsPerMinute: null,
	},
	{
		id: 'custom',
		name: 'Other',
		kind: 'openai',
		baseUrl: '',
		keysUrl: null,
		requestsPerMinute: null,
	},
]

export const presetOf = (id: string): Preset | undefined =>
	PRESETS.find((preset) => preset.id === id)
