export type MessageValues = {
	symbol: string
	interval: string
	time: string
	level: string
	text: string
}

const PLACEHOLDER = /\{\{\s*(symbol|interval|time|level|text)\s*\}\}/g

export const formatMessage = (template: string, values: MessageValues): string =>
	template.replaceAll(PLACEHOLDER, (_match, key: keyof MessageValues) => values[key])
