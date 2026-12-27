import { expect, test } from './reading.ts'

test('the search opens a page from the keyboard', async ({ page }) => {
	await page.goto('/')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await page.keyboard.press('Control+k')
	const field = page.getByRole('dialog').getByRole('textbox')
	await expect(field).toBeFocused()
	await field.fill('notif')
	await page.keyboard.press('Enter')
	await expect(page).toHaveURL(/\/notifications/)
})

test('the first Tab offers to skip the menu', async ({ page }) => {
	await page.goto('/account')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await page.keyboard.press('Tab')
	await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(page.locator('#main')).toBeFocused()
})

test('the chart shows its candles area', async ({ page, problems }) => {
	await page.goto('/chart')
	await expect(page.locator('canvas').first()).toBeVisible()
	expect(problems).toEqual([])
})

test('the server says it is well', async ({ request }) => {
	const answer = await request.get('/api/health')
	expect(answer.ok()).toBe(true)
})
