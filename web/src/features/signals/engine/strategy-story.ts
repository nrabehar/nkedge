import { signalsCopy } from '../copy'

export const strategyStory = (slug: string, side: 'long' | 'short'): string =>
	signalsCopy.stories[slug]?.[side] ?? signalsCopy.detail.unknownStrategy

export const ruleStory = (slug: string): string =>
	signalsCopy.ruleStories[slug] ?? signalsCopy.detail.unknownStrategy
