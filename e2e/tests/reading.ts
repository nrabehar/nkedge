import { test as base, expect } from '@playwright/test'

type Reading = { problems: string[] }

export const test = base.extend<Reading>({
	problems: [
		async ({ page }, use) => {
			const problems: string[] = []
			page.on('pageerror', (error) => problems.push(error.message))
			page.on('response', (response) => {
				if (response.status() >= 500) problems.push(`${response.status()} ${response.url()}`)
			})
			await page.route('**/api/**', (route) =>
				route.request().method() === 'GET' ? route.continue() : route.abort(),
			)
			await use(problems)
		},
		{ auto: true },
	],
})

export { expect }
