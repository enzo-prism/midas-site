import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

// Keep every browser check, including production smoke runs, out of visitor and download counts.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://www.googletagmanager.com/**', route => route.fulfill({ body: '', contentType: 'application/javascript' }));
    await page.route(/https:\/\/[^/]*google-analytics\.com\//, route => route.abort());
    // Keep Vercel's queue local so test runs never count as visits or downloads, even against production.
    await page.route('**/_vercel/insights/**', route => route.fulfill({ body: '', contentType: 'application/javascript' }));
    // The development SDK loads its script from a separate host and can drain the queue before assertions.
    await page.route('https://va.vercel-scripts.com/**', route => route.fulfill({ body: '', contentType: 'application/javascript' }));
    await use(page);
  },
});
