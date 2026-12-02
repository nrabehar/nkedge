import { defineLocale } from './define-locale'

export type CommonLocale = {
	loading: string
	notFound: { title: string; text: string; back: string }
	error: { title: string; fallback: string; retry: string }
}

const en: CommonLocale = {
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

const fr: CommonLocale = {
	loading: 'Chargement…',
	notFound: {
		title: 'Page introuvable',
		text: 'La page que vous cherchez n’existe pas ou a été déplacée.',
		back: 'Retour à l’accueil',
	},
	error: {
		title: 'Une erreur est survenue',
		fallback: 'Une erreur inattendue s’est produite.',
		retry: 'Réessayer',
	},
}

export const useCommonCopy = defineLocale('common', { en, fr })
