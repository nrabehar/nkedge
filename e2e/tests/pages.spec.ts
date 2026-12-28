import AxeBuilder from '@axe-core/playwright'

import { expect, test } from './reading.ts'

const PAGES = [
	'/',
	'/chart',
	'/markets',
	'/economy',
	'/journal',
	'/signals',
	'/account',
	'/notifications',
	'/login',
	'/admin',
	'/admin/sources',
	'/admin/library',
	'/admin/signals',
	'/admin/fundamentals',
	'/admin/ai',
	'/admin/notifications',
	'/admin/secrets',
	'/admin/access/users',
	'/admin/access/groups',
	'/admin/access/permissions',
	'/admin/access/invitations',
	'/admin/access/service-accounts',
	'/admin/access/sign-in',
	'/admin/access/apps',
	'/admin/access/security',
	'/admin/access/audit',
]

const SHORT_LABELS = ['/chart']
const SETTLE_MS = 2_500

for (const path of PAGES) {
	test(`${path} opens, fits and can be read by everyone`, async ({ page, problems }) => {
		await page.goto(path)
		await expect(page.locator('h1, canvas').first()).toBeVisible()
		await page.waitForTimeout(SETTLE_MS)

		const tooWide = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		)
		expect(tooWide, 'the page scrolls sideways').toBeLessThanOrEqual(0)

		const { violations } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.disableRules(SHORT_LABELS.includes(path) ? ['label-content-name-mismatch'] : [])
			.analyze()
		const serious = violations
			.filter(({ impact }) => impact === 'serious' || impact === 'critical')
			.map(({ id, nodes }) => ({
				id,
				where: nodes.slice(0, 5).map((node) => node.target.join(' ')),
			}))
		expect.soft(serious).toEqual([])
		expect.soft(problems).toEqual([])
	})
}
