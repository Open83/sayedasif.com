import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// WCAG 2.2 AA: every rule tagged A or AA from 2.0, 2.1 and 2.2 (includes target-size, 2.5.8).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const PAGES = [
	{ name: 'Home', path: '/' },
	{ name: 'Services', path: '/services/' },
	{ name: 'Contact', path: '/contact/' },
	{ name: 'Case study: Invoice Ninja', path: '/case-studies/invoice-ninja-exploratory-testing/' },
];

async function open(page: Page, path: string) {
	await page.goto(path, { waitUntil: 'load' });
	// Let web fonts and lazy images settle so contrast and size are measured on the final layout.
	await page.evaluate(() => document.fonts.ready);
}

function describe(v: { id: string; impact?: string | null; help: string; nodes: { target: unknown[]; html: string }[] }) {
	return `${v.id} (${v.impact}): ${v.help}\n` + v.nodes.slice(0, 5).map((n) => `    ${n.target.join(' ')}  ${n.html.slice(0, 140)}`).join('\n');
}

for (const p of PAGES) {
	test.describe(p.name, () => {
		test('axe: no WCAG 2.2 AA violations', async ({ page }, info) => {
			await open(page, p.path);
			const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
			await info.attach('axe-violations.json', { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });
			expect(results.violations.map(describe), `${results.violations.length} violation(s) on ${p.path} (${info.project.name})`).toEqual([]);
		});

		test('every link, button and form control has an accessible name', async ({ page }) => {
			await open(page, p.path);
			const nameless = await page.evaluate(() => {
				const bad: string[] = [];
				const visible = (e: Element) => { const r = (e as HTMLElement).getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]'); };
				for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea')) {
					if (!visible(e)) continue;
					const label = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title') || (e as HTMLInputElement).labels?.[0]?.textContent || e.textContent || '';
					if (!label.trim() && !(e.querySelector('img[alt]:not([alt=""])'))) bad.push(`${e.tagName.toLowerCase()} ${e.outerHTML.slice(0, 120)}`);
				}
				return bad;
			});
			expect(nameless).toEqual([]);
		});

		test('keyboard: skip link first, every stop is visible and shows a focus indicator', async ({ page }, info) => {
			test.skip(info.project.name.startsWith('mobile'), 'keyboard order is checked on desktop widths');
			await open(page, p.path);
			await page.keyboard.press('Tab');
			const first = await page.evaluate(() => (document.activeElement as HTMLElement)?.textContent?.trim());
			expect(first).toMatch(/skip to content/i);

			const problems: string[] = [];
			for (let i = 0; i < 40; i++) {
				const stop = await page.evaluate(() => {
					const e = document.activeElement as HTMLElement | null;
					if (!e || e === document.body) return null;
					const r = e.getBoundingClientRect();
					const s = getComputedStyle(e);
					const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
					const shadow = s.boxShadow !== 'none';
					return { tag: e.tagName.toLowerCase(), text: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 40), hasIndicator: outline || shadow, onScreen: r.width > 0 && r.height > 0 };
				});
				if (!stop) break;
				if (!stop.onScreen) problems.push(`invisible focus stop: ${stop.tag} "${stop.text}"`);
				if (!stop.hasIndicator) problems.push(`no focus indicator: ${stop.tag} "${stop.text}"`);
				await page.keyboard.press('Tab');
			}
			expect(problems).toEqual([]);
		});
	});
}

test.describe('Icon-only links', () => {
	test('footer social links and the floating WhatsApp button have accessible names', async ({ page }) => {
		await open(page, '/');
		const social = page.locator('footer .social-icon');
		expect(await social.count()).toBeGreaterThanOrEqual(2);
		for (const link of await social.all()) await expect(link).toHaveAccessibleName(/\S/);
		const wa = page.locator('[data-whatsapp]');
		expect(await wa.count()).toBeGreaterThanOrEqual(1);
		for (const el of await wa.all()) await expect(el).toHaveAccessibleName(/whatsapp/i);
	});
});

test.describe('Forms', () => {
	for (const path of ['/contact/', '/services/']) {
		test(`${path}: each visible field has a label`, async ({ page }) => {
			await open(page, path);
			const fields = page.locator('form input:not([type=hidden]):not([tabindex="-1"]), form select, form textarea');
			expect(await fields.count()).toBeGreaterThan(2);
			for (const f of await fields.all()) await expect(f).toHaveAccessibleName(/\S/);
		});
	}
});

test.describe('External links announce a new tab', () => {
	test('target=_blank links say so for screen readers', async ({ page }) => {
		const all: string[] = [];
		for (const path of ['/', '/services/', '/contact/', '/proof-of-work/', '/case-studies/invoice-ninja-exploratory-testing/']) {
			await open(page, path);
			const bad = await page.evaluate(() => [...document.querySelectorAll('a[target=_blank]')].filter((a) => !/new tab/i.test((a.getAttribute('aria-label') || '') + ' ' + (a.textContent || ''))).map((a) => a.outerHTML.slice(0, 120)));
			all.push(...bad.map((b) => path + '  ' + b));
		}
		expect(all).toEqual([]);
	});
});
