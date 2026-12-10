import { defineConfig } from '@playwright/test';

/**
 * Runs against a local copy of the site by default (scripts/verify/serve.js models the Vercel rules), or against
 * any deployed URL: BASE_URL=https://sayedasif.com npx playwright test
 * retries are 0: a violation is reported, never retried away.
 */
const external = process.env.BASE_URL || undefined;
const port = 8123;

export default defineConfig({
	testDir: './tests',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: 0,
	workers: process.env.CI ? 2 : undefined,
	reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'results/a11y.json' }]],
	use: { baseURL: external ?? `http://127.0.0.1:${port}` },
	webServer: external
		? undefined
		: { command: `node ../verify/serve.js ${port}`, url: `http://127.0.0.1:${port}/`, reuseExistingServer: !process.env.CI, timeout: 30_000 },
	projects: [
		{ name: 'desktop-light', use: { viewport: { width: 1280, height: 800 }, colorScheme: 'light' } },
		{ name: 'desktop-dark', use: { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' } },
		{ name: 'mobile-light', use: { viewport: { width: 390, height: 844 }, colorScheme: 'light', hasTouch: true } },
		{ name: 'mobile-dark', use: { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true } },
	],
});
