export type CommonCopy = {
	loading: string
	confirm: string
	cancel: string
	breadcrumb: string
	notFound: { title: string; text: string; back: string }
	error: { title: string; fallback: string; retry: string }
}

export const commonCopy: CommonCopy = {
	loading: 'Loading…',
	confirm: 'Confirm',
	cancel: 'Cancel',
	breadcrumb: 'Breadcrumb',
	notFound: {
		title: 'Page not found',
		text: 'The page you are looking for does not exist or has been moved.',
		back: 'Back to home',
	},
	error: {
		title: 'Something went wrong',
		fallback: 'An unexpected error occurred.',
		retry: 'Try again',
	},
}

export const themeCopy = {
	change: 'Theme',
	light: 'Light',
	dark: 'Dark',
	system: 'System',
}
