import type { Visibility } from '../state/chart-settings'

const CLASSES: Readonly<Record<Visibility, string>> = {
	always: '',
	hover: 'opacity-0 transition-opacity group-hover/chart:opacity-100 focus-within:opacity-100',
	never: 'hidden',
}

export const visibilityClass = (visibility: Visibility): string => CLASSES[visibility]
