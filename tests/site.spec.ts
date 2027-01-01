import { test, expect, type Page } from './browser';

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const captured: string[] = [];
  errors.set(page, captured);
  page.on('pageerror', error => captured.push(error.message));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
});
test.afterEach(async ({ page }) => { expect(errors.get(page)).toEqual([]); });

const money = (text: string | null) => Number(text!.replace(/[^0-9.]/g, ''));

test('the site is dark only, even when the system prefers light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  await expect(page.locator('#theme-toggle')).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(7, 7, 10)');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
});

test('panel provider spends always sum to the illustrative total in both periods', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const panel = page.locator('#panel');
  await expect(panel).toHaveClass(/is-open/);
  for (const [period, total, orbit] of [['This month', '$391.35', '$391'], ['Last 30 days', '$633.45', '$633']]) {
    if (period !== 'This month') await page.getByRole('button', { name: 'Change the demo spend period' }).click();
    await expect(page.locator('#period-name')).toHaveText(period);
    await expect(page.locator('#panel-total')).toHaveText(total);
    await expect(page.locator('#overview-total')).toHaveText(total);
    expect(await page.locator('.tile-name b').allTextContents()).toEqual(await page.locator('[data-spend]').allTextContents());
    await expect(page.locator('#orbit-spend')).toHaveText(orbit);
    const parts = await page.locator('[data-spend]').allTextContents();
    expect(parts).toHaveLength(4);
    expect(parts.reduce((sum, part) => sum + money(part), 0)).toBeCloseTo(money(total), 2);
  }
  await expect(page.locator('.demo-disclaimer')).toContainText(/illustrative/i);
  // Since 0.49.5 Codex headlines the credits held; "usable now" is added only when some apply.
  await expect(page.locator('[data-row="codex"] .banked')).toHaveText('1 available');
  await expect(page.locator('[data-row="codex"] .banked')).toHaveAttribute('title', /1 reset credit held; none apply/);
  // Meta reports no limit, so the demo never invents a percentage for it.
  await expect(page.locator('[data-row="meta"] .pbar')).toHaveCount(0);
  await expect(page.locator('[data-row="meta"]')).toContainText('no reported limit');
});

test('visible menu bar previews another period until the visitor takes over', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  const stage = page.locator('#stage');
  await expect(stage).not.toHaveClass(/is-playing/);
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveClass(/is-playing/);
  await expect(page.locator('#panel')).toHaveClass(/is-open/, { timeout: 6000 });
  await expect(page.locator('#period-name')).toHaveText('Last 30 days', { timeout: 10000 });
  await page.getByRole('button', { name: 'Toggle the illustrative Midas panel' }).click();
  await expect(stage).not.toHaveClass(/is-playing/);
  const open = await page.locator('#panel').evaluate(element => element.classList.contains('is-open'));
  await page.getByRole('button', { name: 'Toggle the illustrative Midas panel' }).click();
  if (open) await expect(page.locator('#panel')).not.toHaveClass(/is-open/);
  else await expect(page.locator('#panel')).toHaveClass(/is-open/);
  await expect(page.locator('#orbit-item')).toHaveAttribute('aria-expanded', String(!open));
});

test('reduced motion shows the finished hero frame without a cursor', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('#stage')).not.toHaveClass(/is-playing/);
  await expect(page.locator('#stage')).toHaveClass(/is-filled/);
  await expect(page.locator('#cursor')).toBeHidden();
  await expect(page.locator('#panel-total')).toHaveText('$391.35');
});

test('provider marquee renders every bundled logo and a static fallback under reduced motion', async ({ page }) => {
  const logos = page.locator('.provider-set:not([aria-hidden]) img');
  expect(await logos.count()).toBe(20);
  const names = (await page.locator('.provider-set:not([aria-hidden]) li').allTextContents()).map((name) => name.trim());
  expect(new Set(names).size).toBe(names.length);
  expect(names).toContain('Claude');
  expect(names).not.toContain('Anthropic');
  for (const logo of await logos.all()) {
    expect(await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  await expect(page.locator('.provider-set[aria-hidden="true"]')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.provider-set[aria-hidden="true"]')).toBeHidden();
  await expect(page.locator('.provider-track')).toHaveCSS('animation-name', 'none');
});

test('navigation covers every section and reveals content on scroll', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const links = page.locator('.header nav a[href^="#"]');
  expect(await links.count()).toBe(5);
  for (const href of await links.evaluateAll(anchors => anchors.map(a => a.getAttribute('href')!))) {
    await expect(page.locator(href)).toHaveCount(1);
  }
  await expect(page.locator('#insights [data-reveal]').first()).toHaveCSS('opacity', '0');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Updates' }).click();
  await expect.poll(async () => page.locator('#insights [data-reveal]:not(.in-view)').count()).toBe(0);
  await page.locator('#download').scrollIntoViewIfNeeded();
  await expect.poll(async () => page.locator('[data-reveal]:not(.in-view)').count()).toBe(0);
  await expect(page.locator('.header nav a[aria-current="true"]')).toHaveCount(1);
});

test('feature bento keeps its live components honest', async ({ page }) => {
  const features = page.locator('#insights');
  await features.scrollIntoViewIfNeeded();
  await expect(features).toContainText('ESTIMATE ≠ YOUR BILL');
  await expect(features).toContainText('5-hour and weekly limits');
  await expect(page.locator('#tiles')).toContainText('First-party models');
  await expect(page.locator('#tiles')).toContainText('Grok Bot');
  const bot = page.locator('[data-row="cursor"] .prow-head');
  await expect(bot).toContainText('Grok Bot');
  await expect(bot.locator('img')).toHaveAttribute('src', '/providers/grok-bot.png');
  await expect(bot.locator('img')).toHaveCSS('filter', 'none');
  await expect(features).toContainText('never averaged');
  await expect(features).toContainText('Billed stays separate');
  await expect(features).toContainText('Liquid Glass on macOS 26');
  await expect(page.locator('i[data-lucide]')).toHaveCount(0);
  // Both the provider values and the rounded percentages reconcile with the Overview.
  const percentages = await page.locator('.share-legend b').allTextContents();
  expect(percentages.reduce((sum, item) => sum + money(item), 0)).toBeCloseTo(100, 0);
  const legend = await page.locator('.tile-name b').allTextContents();
  expect(legend.reduce((sum, item) => sum + money(item), 0)).toBeCloseTo(391.35, 2);
  // Prior days without records stay unavailable rather than showing a zero amount.
  await page.locator('[data-view="history"]').click();
  await page.locator('#chart').scrollIntoViewIfNeeded();
  await expect(page.locator('#chart .col')).toHaveCount(12);
  await expect(page.locator('#chart .col.missing')).toHaveCount(2);
  const before = await page.locator('#chart .col[aria-pressed="true"] i').first().evaluate(element => element.style.height);
  await page.getByRole('button', { name: 'Tokens', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tokens', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('#chart .col[aria-pressed="true"] i').first().evaluate(element => element.style.height)).not.toBe(before);
});

test('the crown opens Overview and a pinned share follows the active period', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#analytics-reject').click();
  await page.locator('.panel-head a').click();
  const codex = page.locator('.share-legend button').first();
  await codex.click();
  await page.mouse.move(10, 10);
  await expect(codex).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ring-label')).toContainText('47.6%');
  await page.locator('#period-button').click();
  await expect(page.locator('#overview-total')).toHaveText('$633.45');
  await expect(page.locator('#ring-label')).toContainText('48.9%');
  await codex.click();
  await expect(codex).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#ring-label')).toContainText('$309.75');
});

test('limits follow the selected order and can be filtered by account', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#analytics-reject').click();
  await page.locator('[data-panel="limits"]').click();
  const first = page.locator('#limits .limit-row').first();
  await expect(first).toContainText('Claude');
  await page.getByRole('button', {name:'Least left'}).click();
  await expect(first).toContainText('Grok Bot weekly');
  await page.getByRole('button', {name:'Most left'}).click();
  await expect(first).toContainText('88% left');
  await page.locator('[data-open="limits"]').click();
  const filter = page.getByRole('searchbox');
  await filter.fill('Personal');
  await expect(page.locator('#limits-view .limit-row')).toHaveCount(1);
  await expect(page.locator('#limits-view .limit-row')).toContainText('24.0% / day');
  await filter.fill('No such account');
  await expect(page.getByRole('status').filter({hasText:'No matching limits'})).toBeVisible();
});

test('reset calendar filters the sample windows and follows account search', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#analytics-reject').click();
  await page.locator('[data-view="limits"]').click();
  const limits = page.locator('#limits-view');
  const rows = limits.locator('.limit-row');
  await expect(rows).toHaveCount(7);
  await expect(limits.locator('.reset-summary')).toContainText('5 resets');
  const today = limits.getByRole('button', { name: 'Today, Dec 12, 1 reset' });
  await today.click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('5-hour');
  await limits.getByRole('button', { name: 'Low · 1' }).click();
  await expect(rows).toContainText('9% left');
  await expect(today).toHaveAttribute('aria-pressed', 'false');
  await limits.getByRole('searchbox').fill('Codex');
  await expect(rows).toHaveCount(2);
  await expect(limits.locator('.reset-summary')).toContainText('2 resets');
  const work = limits.getByRole('button', { name: 'Thu, Dec 17, 1 reset' });
  await work.click();
  await expect(rows).toContainText('Work');
  await work.click();
  await expect(rows).toHaveCount(2);
});

test('monthly history filters daily comparisons and preserves gaps', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#analytics-reject').click();
  await page.locator('.panel-foot [data-open="history"]').click();
  await page.locator('#chart button').nth(2).click();
  const day = page.locator('#day-detail');
  await expect(day).toContainText('Nov 3 · —');
  const combined = await day.innerText();
  await page.locator('#history-provider').selectOption('codex');
  await expect(day).not.toHaveText(combined);
  await page.locator('[data-metric="tokens"]').click();
  await expect(day).toContainText('M tokens');
  await expect(day).toContainText('Nov 3 · —');
  await page.locator('[data-view=value]').click();
  await page.locator('#plan').fill('100');
  await expect(page.locator('#ratio')).toContainText('1.86×');
  await page.locator('#plan').fill('0');
  await expect(page.locator('#ratio')).toContainText('positive');
});

test('DGX Spark names its rate basis and loads the NVIDIA mark unfiltered', async ({ page }) => {
  const spark = page.locator('#dgx-spark');
  await spark.scrollIntoViewIfNeeded();
  await expect(spark).toContainText('DGX Spark. Local tokens, cloud value.');
  await expect(spark).toContainText('LAST 30 DAYS');
  await expect(spark).toContainText('API-EQUIVALENT, NOT A BILL');
  const logo = spark.locator('.nvidia-logo');
  expect(await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(logo).toHaveCSS('filter', 'none');
  const answer = page.locator('#faq details').filter({ hasText: 'How is DGX Spark valued?' });
  await answer.locator('summary').click();
  await expect(answer.locator('p a')).toHaveAttribute('href', 'https://lyceum.technology/models/qwen/qwen3.8-flash-next/');
  await expect(answer).toContainText('not a bill or a savings claim');
});

test('menu-bar modes switch by click and keyboard, with privacy masking', async ({ page }) => {
  await page.locator('#menubar').scrollIntoViewIfNeeded();
  const view = page.locator('#mode-view');
  for (const [mode, caption] of [['Crown', 'Only the crown'], ['Ledger', 'Just the number'], ['Focus', 'remaining quota'], ['Constellation', 'A dash when'], ['Minimal', 'Only the amount'], ['Compact', 'monthly change'], ['Live', 'two provider readings'], ['Orbit', 'weekly allowance']]) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).click();
    await expect(view).toHaveAttribute('data-mode', mode.toLowerCase());
    await expect(page.locator('#mode-caption')).toContainText(caption);
    await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveCount(1);
  }
  await page.keyboard.press('ArrowRight');
  await expect(view).toHaveAttribute('data-mode', 'crown');
  await page.keyboard.press('ArrowRight');
  await expect(view).toHaveAttribute('data-mode', 'ledger');
  await page.getByRole('button', { name: 'Spend privacy' }).click();
  await expect(view).toHaveClass(/is-private/);
  await expect(page.locator('.bm-ledger .bm-money')).not.toHaveCSS('filter', 'none');
});

test('FAQ supports keyboard expansion and closing', async ({ page }) => {
  const summary = page.locator('summary').first();
  const details = page.locator('details').first();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('p')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(details).not.toHaveAttribute('open');
  const privacy = page.locator('#faq details').filter({ hasText: 'What leaves my Mac?' });
  await privacy.locator('summary').click();
  await expect(privacy).toContainText('does not upload your prompts or conversation text');
  await expect(privacy).toContainText('login credentials are never synced');
});

for (const width of [1440, 1024, 390, 320]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    const dimensions = await page.evaluate(() => ({
      content: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth), viewport: document.documentElement.clientWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
}

const pixels = (page: Page) => page.locator('#ascii-crown').evaluate((element: HTMLCanvasElement) => {
  const bytes = element.getContext('2d')!.getImageData(0, 0, element.width, element.height).data;
  let hash = 2166136261;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619);
  return { hash, populated: bytes.some(value => value !== 0) };
});

test('decorative canvas animates normally and remains static with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('#ascii-crown').scrollIntoViewIfNeeded();
  const normal = await pixels(page);
  expect(normal.populated).toBe(true);
  await expect.poll(async () => (await pixels(page)).hash).not.toBe(normal.hash);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(250);
  const reduced = await pixels(page);
  expect(reduced.populated).toBe(true);
  await page.waitForTimeout(800);
  expect(await pixels(page)).toEqual(reduced);
  await expect(page.locator('#ascii-crown')).toHaveAttribute('aria-hidden', 'true');
});

test('updates list releases newest-first with source links', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Updates' }).click();
  const entries = page.locator('.update-list > li');
  await expect(entries).toHaveCount(6);
  await expect(entries.first()).toContainText('0.63.1');
  await expect(entries.nth(1)).toContainText('0.63.0');
  await expect(entries.first().getByRole('heading', { name: 'Grok Build and Bot usage', exact: true })).toBeVisible();
  await expect(entries.first()).toContainText('JAN 1, 2027');
  await expect(entries.first().locator('.latest-pill')).toHaveText('LATEST');
  await expect(page.locator('.latest-pill')).toHaveCount(1);
  await expect(entries.first().locator('.update-source')).toHaveAttribute('href', 'https://github.com/enzo-prism/midas/releases/tag/v0.63.1-midas.1');
  for (const entry of await entries.all()) {
    await expect(entry.locator('.update-source')).toHaveAttribute('href', /enzo-prism\/midas\/releases\/tag\//);
  }
});

test('social preview image is 1200x630 and referenced by Open Graph and Twitter tags', async ({ page }) => {
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(ogImage).toMatch(/\/og\.png(\?v=\d+)?$/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', ogImage!);
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /illustrative/i);
  const size = await page.evaluate(() => new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error('og.png failed to load'));
    image.src = '/og.png';
  }));
  expect(size).toEqual({ width: 1200, height: 630 });
});

test('download CTAs use versioned Midas arm64 app ZIP URLs', async ({ page }) => {
  const links = page.locator('a.download-link');
  expect(await links.count()).toBeGreaterThanOrEqual(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', 'https://github.com/enzo-prism/midas/releases/download/v0.63.1-midas.1/Midas-0.63.1-macos-arm64.zip');
  }
  await expect(page.locator('.release-tag')).toContainText('MIDAS 0.63.1');
  await expect(page.locator('#download .download-link')).toContainText('Download Midas 0.63.1');
  await expect(page.locator('body')).toContainText('APPLE SILICON');
});

test('canonical domain, Search Console tag, and sync claims', async ({ page }) => {
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://midas-ai.dev/');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://midas-ai.dev/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/midas-ai\.dev\//);
  await expect(page.locator('meta[name="google-site-verification"]')).toHaveCount(1);
  const sync = page.locator('#sync');
  await expect(sync).toContainText('Private Tailscale hub or iCloud Drive folder');
  await expect(sync).toContainText('No Midas account needed');
  await expect(sync).toContainText('Prompts stay local');
  await expect(sync).toContainText('DGX Spark');
  await expect(page.locator('body')).not.toContainText('keeps the CodexBar filename');
});


test('search metadata describes the app consistently without billing claims', async ({ page }) => {
  const title = 'Midas — AI Usage Tracker for Mac | Claude, Codex & Cursor';
  const description = 'Check Claude, Codex, Cursor and Gemini limits in your Mac menu bar. Track reset times, token history and estimated API costs with Midas, free and open source.';
  await expect(page).toHaveTitle(title);
  await expect(page.locator('title')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description);
  for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
    await expect(page.locator(selector)).toHaveAttribute('content', title);
  }
  for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
    await expect(page.locator(selector)).toHaveAttribute('content', description);
  }
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Track AI usage on Mac.');
  await expect(page.locator('.lede')).toContainText('Mac’s menu bar');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow, max-image-preview:large');
  await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', /Illustrative Midas Mac Overview/);
});

test('structured app data matches the visible free signed Mac download', async ({ page }) => {
  const data = JSON.parse(await page.locator('#site-schema').innerText());
  expect(data['@context']).toBe('https://schema.org');
  const app = data['@graph'].find((item: Record<string, unknown>) => item['@type'] === 'SoftwareApplication');
  expect(app.name).toBe('Midas');
  expect(app.operatingSystem).toBe('macOS 14 or later');
  expect(app.processorRequirements).toContain('Apple Silicon');
  expect(app.softwareVersion).toBe('0.63.1');
  expect(app.offers).toMatchObject({ price: '0', priceCurrency: 'USD' });
  expect(app.downloadUrl).toBe(await page.locator('a.download-link').first().getAttribute('href'));
  expect(app.aggregateRating).toBeUndefined();
  expect(app.review).toBeUndefined();
  const webpage = data['@graph'].find((item: Record<string, unknown>) => item['@type'] === 'WebPage');
  expect(webpage.mainEntity['@id']).toBe(app['@id']);
  const faq = page.locator('#faq details').filter({ hasText: 'Can I track several accounts?' });
  await faq.locator('summary').click();
  await expect(faq).toContainText('Open Limits');
  await expect(faq).toContainText('Account labels');
  await expect(faq).toContainText('on this Mac');
});

test('robots and sitemap reference the canonical homepage', async ({ request, page }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  expect(await robots.text()).toContain('Sitemap: https://midas-ai.dev/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  expect(xml).toContain('<loc>https://midas-ai.dev/</loc>');
  // The sitemap's lastmod and the WebPage dateModified describe the same content change.
  await page.goto('/');
  const graph = JSON.parse(await page.locator('#site-schema').textContent() ?? '{}')['@graph'] ?? [];
  const modified = graph.find((entity: { '@type'?: string }) => entity['@type'] === 'WebPage')?.dateModified;
  expect(modified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(xml).toContain(`<lastmod>${modified}</lastmod>`);
});

test('ring hover, pin, clear and accessible provider key stay in sync', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.click('#analytics-reject');
  const ring = page.locator('.share-ring');
  await ring.scrollIntoViewIfNeeded();
  const box = (await ring.boundingBox())!;
  const arc = {x:box.width*.11, y:box.height*.67};
  await ring.hover({position:arc});
  const label = page.locator('#ring-label');
  await expect(label).toContainText('$142.75');
  await ring.click({position:arc});
  await page.mouse.move(10,10);
  const pinned = page.locator('.share-legend [aria-pressed=true]');
  await expect(pinned).toContainText('Claude');
  await expect(label).toContainText('36.5%');
  await page.click('#overview-period');
  await expect(label).toContainText('$221.30');
  await pinned.press('Enter');
  await expect(pinned).toHaveCount(0);
  await page.click('[data-view=alerts]');
  await page.click('[data-alert=recap]');
  await expect(page.locator('#notification')).toContainText('104.7M');
  await page.click('.app-name');
  await expect(page.locator('#overview-view')).toBeVisible();
});

test('daily history and Overview have the same values for all seven days', async ({page}) => {
  await page.click('#analytics-reject');
  const labels = await page.locator('.week button').evaluateAll(buttons => buttons.map(b=>b.getAttribute('aria-label')!));
  expect(labels).toHaveLength(7);
  await page.click('[data-view=history]');
  await page.click('[data-metric=tokens]');
  for (const [i,label] of labels.entries()) {
    await page.locator('.col').nth(i+5).click();
    await expect(page.locator('#day-detail')).toContainText(label.replace(', ', ' · '));
  }
  await expect(page.locator('#history-mix .pbar')).toHaveCount(4);
  await page.selectOption('#history-provider','codex');
  await expect(page.locator('#history-mix')).toContainText('47.9%');
});

test('hero signal field suspends off screen and with reduced motion', async ({page}) => {
  const pixel = () => page.locator('.signal').evaluate((canvas:HTMLCanvasElement) => {
    // A worker owns the visible canvas, so read a copy.
    const copy = document.createElement('canvas');
    copy.width = Math.min(360, canvas.width);
    copy.height = canvas.height;
    const context = copy.getContext('2d')!;
    context.drawImage(canvas,0,0);
    const image = context.getImageData(0,0,copy.width,copy.height);
    return image.data.reduce((sum,n)=>sum+n,0);
  });
  const start = await pixel();
  await expect.poll(pixel).not.toBe(start);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(200);
  const frozen = await pixel();
  expect(frozen).toBeGreaterThan(0);
  await page.waitForTimeout(250);
  expect(await pixel()).toEqual(frozen);
  await page.locator('#faq').scrollIntoViewIfNeeded();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForTimeout(250);
  const paused = await pixel();
  await page.waitForTimeout(250);
  expect(await pixel()).toEqual(paused);
});

test('endless animations stay on the compositor, so an idle page costs no main-thread work', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const animated = await page.evaluate(() => document.getAnimations()
    .filter(animation => animation.effect?.getComputedTiming().iterations === Infinity)
    .flatMap(animation => (animation.effect as KeyframeEffect).getKeyframes().flatMap(frame => Object.keys(frame)))
    .filter(key => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)));
  expect(animated.length).toBeGreaterThan(0);
  // strokeDashoffset belongs to the sync diagram, which pauses off screen.
  expect(animated.filter(key => !['transform', 'opacity', 'strokeDashoffset'].includes(key))).toEqual([]);
});
