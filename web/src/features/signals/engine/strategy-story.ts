import { signalsCopy } from '../copy'

export const strategyStory = (slug: string, side: 'long' | 'short'): string =>
	signalsCopy.stories[slug]?.[side] ?? signalsCopy.detail.unknownStrategy
