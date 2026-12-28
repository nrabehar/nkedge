import { defineConfig } from '@playwright/test'

const channel = process.env.E2E_BROWSER

export default defineConfig({
	testDir: './tests',
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: process.env.E2E_URL ?? 'http://localhost:8090',
		serviceWorkers: 'block',
		trace: process.env.CI ? 'retain-on-failure' : 'off',
		...(channel ? { channel } : {}),
	},
	projects: [
		{ name: 'desktop', use: { viewport: { width: 1366, height: 654 }, colorScheme: 'dark' } },
		{
			name: 'light',
			use: { viewport: { width: 1366, height: 654 }, colorScheme: 'light' },
			testMatch: 'pages.spec.ts',
		},
		{
			name: 'phone',
			use: { viewport: { width: 390, height: 780 }, hasTouch: true },
			testMatch: 'pages.spec.ts',
		},
	],
})
