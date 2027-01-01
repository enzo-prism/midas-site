import { test, expect, type Page } from './browser';

// Search and answer-engine contract for every indexable page. Runs against the dev server or,
// with BASE_URL=https://midas-ai.dev, against production.
const origin = 'https://midas-ai.dev';
const indexable = ['/', '/claude', '/codex', '/cursor', '/gemini', '/providers', '/ai-spend', '/usage-limits', '/token-usage', '/multiple-accounts'];
const download = 'https://github.com/enzo-prism/midas/releases/download/v0.63.1-midas.1/Midas-0.63.1-macos-arm64.zip';
const canonicalOf = (path: string) => `${origin}${path}`;

type Entity = Record<string, any>;
async function schemas(page: Page): Promise<Entity[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap(block => {
    const data = JSON.parse(block);
    return data['@graph'] ?? [data];
  });
}
const visibleText = (text: string) => text.replace(/\s+/g, ' ').trim();

async function sitemapDates(request: import('@playwright/test').APIRequestContext) {
  const xml = await (await request.get('/sitemap.xml')).text();
  return Object.fromEntries([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(([, loc, date]) => [loc, date]));
}

test('the sitemap lists exactly the indexable pages', async ({ request }) => {
  const dates = await sitemapDates(request);
  expect(Object.keys(dates).sort()).toEqual(indexable.map(canonicalOf).sort());
});

for (const path of indexable) {
  test(`${path} is a complete, self-consistent search result`, async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    const canonical = canonicalOf(path);

    // One title, one description, one H1, a self-referencing canonical, and matching social tags.
    const title = await page.title();
    expect(title.length).toBeGreaterThan(20);
    expect(title.length).toBeLessThanOrEqual(62);
    expect(title).toContain('Midas');
    const description = (await page.locator('meta[name="description"]').getAttribute('content'))!;
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(160);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow, max-image-preview:large');
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) await expect(page.locator(selector)).toHaveAttribute('content', title);
    for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) await expect(page.locator(selector)).toHaveAttribute('content', description);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

    // Structured data: the page entity matches the head, and its date matches the sitemap.
    const entities = await schemas(page);
    const webpage = entities.find(entity => entity['@type'] === 'WebPage')!;
    expect(webpage.url).toBe(canonical);
    expect(webpage.name).toBe(title);
    expect(webpage.description).toBe(description);
    expect((await sitemapDates(request))[canonical]).toBe(webpage.dateModified);
    const app = entities.find(entity => entity['@type'] === 'SoftwareApplication')!;
    expect(app['@id']).toBe(`${origin}/#app`);
    expect(app.offers).toMatchObject({ price: '0', priceCurrency: 'USD' });
    expect(app.softwareVersion).toBe('0.63.1');
    expect(app.downloadUrl).toBe(download);
    expect(app.aggregateRating).toBeUndefined();
    expect(app.review).toBeUndefined();
    if (path !== '/') {
      const crumbs = entities.find(entity => entity['@type'] === 'BreadcrumbList')!;
      expect(crumbs.itemListElement.at(-1).item).toBe(canonical);
      expect(crumbs.itemListElement[0].item).toBe(`${origin}/`);
      await expect(page.locator('nav.crumbs a[href="/"]')).toHaveCount(1);
    }

    // FAQPage markup is generated from, and therefore matches, the visible questions and answers.
    const faq = entities.find(entity => entity['@type'] === 'FAQPage')!;
    expect(faq.url).toBe(canonical);
    const items = page.locator('.faq-items details');
    expect(faq.mainEntity).toHaveLength(await items.count());
    for (const [index, question] of faq.mainEntity.entries()) {
      const item = items.nth(index);
      const id = await item.getAttribute('id');
      expect(question.url).toBe(`${canonical}#${id}`);
      expect(question['@id']).toBe(question.url);
      await expect(item.locator('.answer-link')).toHaveAttribute('href', '#' + id);
      expect(question.name).toBe(visibleText(await item.locator('summary').textContent() ?? ''));
      expect(question.acceptedAnswer.text).toBe(visibleText(await item.locator('p').textContent() ?? ''));
    }

    // Every download points at the current verified archive; icons rendered; footer links the trackers.
    const links = page.locator('a.download-link');
    expect(await links.count()).toBeGreaterThanOrEqual(2);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', download);
    await expect(page.locator('i[data-lucide]')).toHaveCount(0);
    for (const tracker of indexable.slice(1)) {
      await expect(page.locator(`footer a[href="${tracker}"]`)).toHaveCount(1);
    }
    await expect(page.locator('body')).toContainText(/illustrative/i);
    expect(errors).toEqual([]);
  });
}

test('titles and descriptions are unique across pages', async ({ page }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of indexable) {
    await page.goto(path);
    titles.add(await page.title());
    descriptions.add((await page.locator('meta[name="description"]').getAttribute('content'))!);
  }
  expect(titles.size).toBe(indexable.length);
  expect(descriptions.size).toBe(indexable.length);
});

test('every internal link on every page resolves', async ({ page, request }) => {
  const seen = new Set<string>();
  const ids = new Map<string, Set<string>>();
  const fragments = new Set<string>();
  for (const path of indexable) {
    await page.goto(path);
    const targets = await page.locator('[id]').evaluateAll(nodes => nodes.map(node => node.id));
    expect(new Set(targets).size, path).toBe(targets.length);
    ids.set(path, new Set(targets));
    const hrefs = await page.locator('a[href^="/"],a[href^="#"]').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')!));
    for (const href of hrefs) {
      const { pathname, hash } = new URL(href, canonicalOf(path));
      seen.add(pathname);
      if (hash) fragments.add(pathname + hash);
    }
  }
  for (const fragment of fragments) {
    const [path, id] = fragment.split('#');
    expect(ids.get(path)?.has(id), fragment).toBe(true);
  }
  expect([...seen]).toEqual(expect.arrayContaining(indexable));
  for (const href of seen) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
});

test('provider pages are reachable from the homepage and from each other', async ({ page }) => {
  await page.goto('/');
  for (const path of ['/claude', '/codex', '/cursor', '/gemini', '/ai-spend']) {
    await expect(page.locator(`.tracker-links a[href="${path}"]`)).toHaveCount(1);
  }
  await expect(page.locator('.section-kicker a[href="/providers"]')).toHaveCount(1);
  await page.goto('/claude');
  for (const path of ['/codex', '/cursor', '/gemini', '/providers', '/ai-spend']) {
    await expect(page.locator(`.related a[href="${path}"]`)).toHaveCount(1);
  }
  await expect(page.locator('.header nav a[aria-current="page"]')).toHaveText('Claude');
});

test('the providers page lists all 54 providers once, and its counts agree', async ({ page }) => {
  await page.goto('/providers');
  const names = (await page.locator('.ptable h3').allTextContents()).map(name => name.trim());
  const directory = (await schemas(page)).find(entity => entity['@type'] === 'ItemList')!;
  const ids = await page.locator('.ptable li').evaluateAll(rows => rows.map(row => row.id));
  const descriptions = await page.locator('.ptable li p').allTextContents();
  expect(await page.locator('.provider-link').evaluateAll(links => links.map(link => link.getAttribute('href'))))
    .toEqual(ids.map(id => '#' + id));
  expect(directory.numberOfItems).toBe(54);
  expect(directory.itemListElement).toEqual(names.map((name, i) => ({
    '@type': 'ListItem', position: i + 1, name, description: descriptions[i], url: canonicalOf('/providers#' + ids[i]),
  })));
  expect(names).toHaveLength(54);
  expect(new Set(names).size).toBe(54);
  for (const name of ['Codex', 'Claude', 'Grok Bot', 'Gemini', 'Meta', 'OpenRouter', 'GitHub Copilot', 'DGX Spark', 'Higgsfield']) expect(names).toContain(name);
  await expect(page.locator('.lede')).toContainText('tracks 54 AI services');
  const faq = page.locator('.faq-items details').filter({ hasText: 'How many AI providers' });
  await expect(faq).toContainText('supports 54 providers');
  await expect(page.locator('.ptable a[href="/claude"]').first()).toBeVisible();
});

test('AI spend copy never presents an estimate as a bill or savings', async ({ page }) => {
  await page.goto('/ai-spend');
  await expect(page.locator('main')).toContainText('never a bill');
  await expect(page.locator('main')).toContainText('Missing is never $0');
  await expect(page.locator('main')).toContainText('Billed stays separate');
  await expect(page.locator('main')).not.toContainText(/you saved \$|save up to/i);
  // The illustrative estimate rows sum to the total, and the billed row is kept out of it.
  const rows = await page.locator('.pcard .prow b').allTextContents();
  const amounts = rows.map(text => Number(text.replace(/[^0-9.]/g, '')));
  expect(amounts.slice(0, 4).reduce((sum, value) => sum + value, 0)).toBeCloseTo(391.35, 2);
  await expect(page.locator('.pcard .panel-amount')).toHaveText('$391.35');
});

test('llms.txt summarizes the product and links every page', async ({ request }) => {
  const response = await request.get('/llms.txt');
  expect(response.ok()).toBeTruthy();
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text.startsWith('# Midas\n')).toBe(true);
  expect(text).toMatch(/^> Midas is a free, open-source macOS menu-bar app/m);
  expect(text).toContain('Midas 0.63.1');
  expect(text).toContain(download);
  for (const path of indexable) expect(text).toContain(`](${canonicalOf(path)})`);
  expect(text).toContain('never a bill');
});

test('robots allows search and answer engines and points to the sitemap', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
  for (const agent of ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot', 'Bingbot']) expect(robots).toContain(`User-agent: ${agent}`);
  expect(robots).toContain('Sitemap: https://midas-ai.dev/sitemap.xml');
});

test('the 404 page is not indexable and missing routes return 404', async ({ page, request }) => {
  const missing = await request.get('/this-page-does-not-exist');
  expect(missing.status()).toBe(404);
  await page.goto('/404');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('.related a[href="/claude"]')).toHaveCount(1);
});

for (const width of [390, 320]) {
  test(`content pages have no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of indexable.slice(1)) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

test('Grok Build and Bot share one weekly limit in the Cursor example', async ({ page }) => {
  await page.goto('/cursor');
  const card = page.locator('.pcard-wrap');
  await expect(card).toContainText('ILLUSTRATIVE DATA · UNIFIED PLAN');
  await expect(card.locator('.pbar')).toHaveCount(1);
  await expect(card.locator('.prow-head')).toContainText('Grok Build & Bot');
  const shares = await card.locator('.prow-meta').last().innerText();
  expect(shares).toMatch(/Grok Build [0-9]+% · Grok Bot [0-9]+% · Bugbot [0-9]+%/);
  const used = [...shares.matchAll(/([0-9]+)%/g)].reduce((sum, match) => sum + Number(match[1]), 0);
  await expect(card.locator('.prow-head b')).toHaveText(`${100 - used}% left`);
  await expect(card.locator('.pbar span')).toHaveAttribute('style', `--fill:${100 - used}%`);
  await expect(page.locator('#cursor-plans')).toContainText('last known');
});

test('provider search recognizes the shared Cursor account and restores all groups', async ({ page }) => {
  await page.goto('/providers');
  const search = page.getByRole('searchbox');
  await search.fill('cursor');
  await expect(page.locator('.ptable li:visible h3')).toHaveText('Grok Bot');
  await search.fill('xyzxyz');
  await expect(page.locator('output')).toContainText('No matches');
  await search.clear();
  await expect(page.locator('.ptable li:visible')).toHaveCount(54);
  for (const section of await page.locator('.group-title').all()) {
    const actual = await section.evaluate(title => title.nextElementSibling!.childElementCount);
    await expect(section.locator('span')).toContainText(actual + ' ·');
  }
});

test.describe('static search content', () => {
  test.use({ javaScriptEnabled: false });
  test('all answers and provider names are readable without running scripts', async ({ page }) => {
    for (const path of indexable) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      const first = page.locator('.faq-items details').first();
      await expect(page.locator('.faq-items')).toHaveCSS('opacity', '1');
      await page.evaluate(() => document.fonts.ready);
      const summary = first.locator('summary');
      await summary.click();
      await expect(first.locator('p')).toBeVisible();
      await summary.press('Enter');
      await expect(first.locator('p')).toBeHidden();
      await expect(page.locator('[data-nosnippet] .faq-items, [data-nosnippet] h1')).toHaveCount(0);
      if (path === '/providers') await expect(page.locator('.ptable li')).toHaveCount(54);
      if (path === '/usage-limits') await expect(page.locator('#even-pace-explained')).toContainText('10%');
    }
  });
});

test('direct answer links reveal the right question on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/claude', '/multiple-accounts']) {
    await page.goto(path);
    const targets = page.locator('.faq-items details');
    const link = await targets.last().locator('.answer-link').getAttribute('href');
    await page.goto(path + link);
    await expect(targets.last().locator('p')).toBeInViewport();
    await page.reload();
    await expect(targets.last().locator('p')).toBeInViewport();
    await page.goto(path + await targets.first().locator('.answer-link').getAttribute('href'));
    await expect(targets.first().locator('p')).toBeInViewport();
  }
});

test('provider links still reveal a row excluded by a previous filter', async ({ page }) => {
  await page.goto('/providers');
  await page.getByRole('searchbox').fill('cursor');
  await page.locator('#compare-providers a[href="#provider-meta"]').click();
  await expect(page.locator('#provider-meta')).toBeInViewport();
});

test('the usage calculator switches units at 24 hours and handles an empty allowance', async ({ page }) => {
  await page.goto('/usage-limits');
  const result = page.locator('#even-pace');
  await expect(result).toHaveText('10% per day');
  await page.locator('#hours').fill('24');
  await expect(result).toHaveText('30% per day');
  await page.locator('#hours').fill('8');
  await expect(result).toHaveText('3.75% per hour');
  await page.locator('#remaining').fill('0');
  await expect(result).toHaveText('0% per hour');
});

test('guide headlines and release citations match the visible source links', async ({ page }) => {
  for (const path of indexable.slice(1)) {
    await page.goto(path);
    const graph = await schemas(page);
    const web = graph.find(item => item['@type'] === 'WebPage')!;
    expect(web.headline).toBe(visibleText(await page.locator('h1').textContent() ?? ''));
    const sources = await page.locator('.guide-source a').evaluateAll(links =>
      links.map(link => ({ '@type': 'CreativeWork', url: link.getAttribute('href'), name: link.textContent })));
    expect(sources.length).toBeGreaterThanOrEqual(2);
    expect(web.citation).toEqual(sources);
    const release = new URL(download).pathname.split('/').at(-2);
    for (const link of sources) expect(link.url).toContain('/' + release);
    const image = graph.find(item => item['@id'] === web.primaryImageOfPage['@id'])!;
    expect(image.contentUrl).toBe(await page.locator('meta[property="og:image"]').getAttribute('content'));
  }
});

test('the plan calculator distinguishes zero, missing, invalid and partial estimates', async ({ page }) => {
  await page.goto('/ai-spend#plan-calculator');
  const ratio = page.locator('#ratio');
  await expect(ratio).toHaveText('9×');
  await page.locator('#estimate').fill('186.40');
  await expect(ratio).toHaveText('9.32×');
  await page.locator('#partial').check();
  await expect(ratio).toHaveText('Partial estimate');
  await page.locator('#partial').uncheck();
  await page.locator('#price').fill('0');
  await expect(ratio).toHaveText('Check price');
  await page.locator('#price').fill('20');
  for (const value of ['', '-5']) {
    await page.locator('#estimate').fill(value);
    await expect(ratio).toHaveText('Check estimate');
  }
  await page.locator('#estimate').fill('0');
  await expect(ratio).toHaveText('0×');
  await page.locator('#estimate').fill('0.01');
  await expect(ratio).toHaveText('<0.01×');
});

test('directory search handles product names and non-adjacent terms', async ({ page }) => {
  await page.goto('/providers');
  const search = page.getByRole('searchbox');
  await search.fill('ChatGPT');
  await expect(page.locator('.ptable li:visible h3')).toHaveText('Codex');
  await search.fill('cursor weekly');
  await expect(page.locator('.ptable li:visible h3')).toHaveText('Grok Bot');
  await search.fill('Claude 5 hour');
  await expect(page.locator('.ptable li:visible h3')).toHaveText('Claude');
});

test.describe('search landing pages with scripts disabled', () => {
  test.use({ javaScriptEnabled: false });
  test('comparison tables, worked examples and source links are available in the HTML', async ({ page, request }) => {
    const summary = await (await request.get('/llms.txt')).text();
    for (const path of indexable) {
      await page.goto(path);
      await expect(page.locator('.lede')).toBeVisible();
      for (const [,target,id] of summary.matchAll(/\(https:\/\/midas-ai.dev(\/[\w-]*)#([\w-]+)\)/g)) {
        if (target === path) await expect(page.locator('#'+id)).toBeVisible();
      }
      if (['/claude','/codex','/cursor','/gemini','/providers','/usage-limits','/token-usage'].includes(path)) {
        await expect(page.locator('table[aria-labelledby]')).toBeVisible();
        expect(await page.locator('table tbody tr').count()).toBeGreaterThanOrEqual(3);
        await expect(page.locator('[data-nosnippet] table')).toHaveCount(0);
      }
      if (path === '/providers') await expect(page.locator('#find-provider')).toBeHidden();
      if (path === '/ai-spend') {
        await expect(page.locator('.plan-tool')).toBeHidden();
        await expect(page.locator('#plan-calculator .prose')).toContainText('9×');
      }
    }
  });
});
