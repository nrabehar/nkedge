export const DOCUMENT_NAMES = {
	'chart.workspace': 'Charts and open panels',
	'chart.layouts': 'Chart layouts',
	'chart.drawings': 'Drawings',
	'chart.watchlists': 'Watchlists',
	'chart.templates': 'Chart templates',
	'chart.scripts': 'My scripts',
	'chart.alerts': 'Chart alerts',
	'chart.paper': 'Practice trading',
	'chart.settings': 'Chart settings',
	'chart.intervals': 'Favourite intervals',
	'chart.tools': 'Favourite tools',
	'chart.appearance': 'Chart colours',
	'guide.progress': 'First steps',
	'search.recent': 'Recent searches',
} as const

export type DocumentKey = keyof typeof DOCUMENT_NAMES

const isDocumentKey = (key: string): key is DocumentKey => key in DOCUMENT_NAMES

export const documentName = (key: string): string =>
	isDocumentKey(key) ? DOCUMENT_NAMES[key] : key
