export type CommonCopy = {
	loading: string
	notFound: { title: string; text: string; back: string }
	error: { title: string; fallback: string; retry: string }
}

export const commonCopy: CommonCopy = {
	loading: 'Loading…',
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
