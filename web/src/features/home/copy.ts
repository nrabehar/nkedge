import { formatLag } from '#/admin'

import type { IssueKey, StageKey } from './engine/desk'

const issues: Record<IssueKey, { text: (count: number) => string; action: string }> = {
	silence: {
		text: (seconds) =>
			`No new price for ${formatLag(seconds)}. Check that the price collector is running.`,
		action: 'Open monitor',
	},
	prices: {
		text: (count) =>
			count === 1
				? '1 price series is not up to date'
				: `${count} price series are not up to date`,
		action: 'Open monitor',
	},
	markets: {
		text: (count) =>
			count === 1
				? '1 market stopped publishing or could not be tested'
				: `${count} markets stopped publishing or could not be tested`,
		action: 'See markets',
	},
	macro: {
		text: (count) =>
			count === 1
				? '1 economic data source is failing'
				: `${count} economic data sources are failing`,
		action: 'See sources',
	},
	ai: {
		text: (count) =>
			count === 1
				? '1 AI provider is having trouble'
				: `${count} AI providers are having trouble`,
		action: 'See providers',
	},
}

const stages: Record<
	StageKey,
	{
		title: string
		unit: (count: number) => string
		next: string
		action: string
		headline: string
	}
> = {
	prices: {
		title: 'Prices',
		unit: () => 'series collected',
		next: 'Connect a source and choose what to collect.',
		action: 'Add a source',
		headline: 'Start by collecting prices',
	},
	strategies: {
		title: 'Strategies',
		unit: () => 'ready to run',
		next: 'Publish a strategy in the script library.',
		action: 'Open the library',
		headline: 'Next, publish a strategy',
	},
	models: {
		title: 'Models',
		unit: () => 'running',
		next: 'Run a strategy with the settings you want.',
		action: 'Create a model',
		headline: 'Next, create a model',
	},
	markets: {
		title: 'Markets',
		unit: (count) => (count === 1 ? 'passed its test' : 'passed their test'),
		next: 'None has passed yet. Tests run on their own.',
		action: 'See results',
		headline: 'Your models are being tested',
	},
	signals: {
		title: 'Signals',
		unit: () => 'open now',
		next: 'None open. They appear here when a setup forms.',
		action: 'Open the chart',
		headline: 'Everything runs, waiting for a setup',
	},
}

export const homeCopy = {
	headline: {
		loading: 'Checking your platform',
		issues: (count: number) => (count === 1 ? '1 thing needs you' : `${count} things need you`),
		unknown: 'Some checks could not run',
		running: 'Everything is running',
		signals: (count: number) => (count === 1 ? '1 open signal' : `${count} open signals`),
		noSignals: 'No open signal right now',
		plain: 'Your markets are ready',
		signalHint:
			'A signal tells you when to buy or sell, with a stop to limit losses and a target. New ones appear here on their own.',
	},
	failed: (count: number) =>
		count === 1
			? 'One check did not answer, so this page may be incomplete.'
			: `${count} checks did not answer, so this page may be incomplete.`,
	retry: 'Try again',
	chart: 'Open the chart',
	issuesTitle: 'To handle',
	issues,
	chainTitle: 'From prices to signals',
	stages,
	signals: {
		title: 'Open signals',
		side: { long: 'Buy', short: 'Sell' },
		stop: 'Stop',
		target: 'Target',
		open: (symbol: string) => `See ${symbol} on the chart`,
		more: (count: number) => `Show all ${count} signals`,
	},
	releases: {
		title: 'Economic news in the next 24 hours',
		hint: 'Prices can move fast around these times. Select a bar to see what is due.',
		more: (count: number) => `Show all ${count}`,
		now: 'Now',
		until: (value: string) => `in ${value}`,
		at: (time: string, count: number) =>
			`${time}, ${count} ${count === 1 ? 'release' : 'releases'}`,
		empty: 'No important release in the next 24 hours.',
		failed: 'The releases could not be loaded.',
		forecast: (value: string) => `Forecast ${value}`,
	},
}
