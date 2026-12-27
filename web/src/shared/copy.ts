export type CommonCopy = {
	loading: string
	search: string
	searchOptions: (count: number) => string
	noOption: (query: string) => string
	cancel: string
	close: string
	irreversible: string
	notYet: string
	typeToConfirm: string
	discard: { question: string; confirm: string; keep: string }
	breadcrumb: string
	row: (position: number) => string
	removeRow: string
	numberRange: (min: number, max: number) => string
	backTo: (title: string) => string
	denied: { title: string; needs: (actions: string) => string; or: string; back: string }
	notFound: { title: string; text: string; back: string }
	error: { title: string; fallback: string; retry: string; away: string; awayHint: string }
}

export const commonCopy: CommonCopy = {
	loading: 'Loading…',
	search: 'Search',
	searchOptions: (count) => `Search ${count} choices`,
	noOption: (query) => `Nothing matches “${query}”.`,
	cancel: 'Cancel',
	close: 'Close',
	irreversible: 'This cannot be undone.',
	notYet: 'This cannot be deleted yet',
	typeToConfirm: 'To confirm, type',
	discard: {
		question: 'Discard what you entered?',
		confirm: 'Discard',
		keep: 'Keep editing',
	},
	breadcrumb: 'Breadcrumb',
	row: (position) => `row ${position}`,
	removeRow: 'Remove',
	numberRange: (min, max) =>
		`Use a number from ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.`,
	backTo: (title) => `Back to ${title}`,
	denied: {
		title: 'You cannot open this page yet',
		needs: (actions) =>
			`It is for people who can: ${actions}. Ask the person who invited you to give you this access.`,
		or: ' or ',
		back: 'Go to Home',
	},
	notFound: {
		title: 'Page not found',
		text: 'The page you are looking for does not exist or has been moved.',
		back: 'Back to home',
	},
	error: {
		title: 'Something went wrong',
		fallback: 'An unexpected error occurred.',
		retry: 'Try again',
		away: 'NkEdge is not answering',
		awayHint: 'It may be restarting. Wait a few seconds, then try again.',
	},
}

export const themeCopy = {
	change: 'Theme',
	light: 'Light',
	dark: 'Dark',
	system: 'System',
}

export const paletteCopy = {
	title: 'Search and commands',
	trigger: 'Search…',
	empty: (query: string) => `Nothing matches “${query}”.`,
	results: (count: number) => (count === 1 ? '1 result' : `${count} results`),
	hint: 'Arrows to move, Enter to run, Esc to close',
}

export const installCopy = {
	action: 'Install the app',
	title: 'Put NkEdge on your home screen',
	share: 'In Safari, press the Share button, then choose “Add to Home Screen”.',
}
