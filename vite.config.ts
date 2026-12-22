import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as lucide from 'lucide';
import { defineConfig, type Connect, type Plugin } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
// Every top-level .html file is a page (index, provider pages, 404). public/ files are copied as-is.
const pages = Object.fromEntries(readdirSync(root).filter(file => file.endsWith('.html')).map(file => [file.slice(0, -5), resolve(root, file)]));

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
const plainText = (html: string) => html
  .replace(/<i\b[^>]*><\/i>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, name: string) => entities[name])
  .replace(/\s+/g, ' ')
  .trim();

// Guides keep one title and description. Build social tags and entity references from
// the same copy, visible breadcrumb, review date and shared download button.
function pageMetadata(html: string) {
  const required = (pattern: RegExp, source = html) => {
    const value = source.match(pattern)?.[1];
    if (!value) throw new Error('Missing page metadata for ' + pattern);
    return value;
  };
  const title = required(/<title>([^<]+)<\/title>/);
  const description = required(/<meta name="description" content="([^"]+)"/);
  const url = required(/<link rel="canonical" href="([^"]+)"/);
  const social = readFileSync(resolve(root, 'partials/social.html'), 'utf8').trim()
    .replaceAll('{{url}}',url).replaceAll('{{title}}',title).replaceAll('{{description}}',description);
  const base = new URL('/', url).href;
  const downloadUrl = required(/data-cta-location="download" href="([^"]+\.zip)"/);
  const providers = [...html.matchAll(/<li[^>]+id="(provider-[^"]+)"[^>]*><h3>(.*?)<\/h3><p>(.*?)<\/p>/g)];
  const sources = required(/<p class="wrap guide-source">(.+?)<\/p>/);
  const citation = [...sources.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([,url,name]) => ({
    '@type': 'CreativeWork', url, name: plainText(name),
  }));
  if (!citation.length) throw new Error('Missing release sources on ' + url);
  const graph: Record<string,unknown>[] = [
    {
      '@type': 'WebPage', '@id': url + '#webpage', url, name: plainText(title),
      description: plainText(description), inLanguage: 'en', citation,
      headline: plainText(required(/<h1[^>]*>(.+?)<\/h1>/)),
      primaryImageOfPage: { '@id': base+'#og-image' },
      dateModified: required(/<time datetime="([\d-]+)"/),
      isPartOf: { '@type': 'WebSite', '@id': base+'#website', name: 'Midas', url: base },
      about: { '@id': base+'#app' }, publisher: { '@id': base+'#prism' },
      breadcrumb: { '@id': url+'#breadcrumb' },
      hasPart: { '@id': url+'#faq' },
      ...(providers.length ? { mainEntity: { '@id': url+'#directory' } } : {}),
    },
    {
      '@type': 'BreadcrumbList', '@id': url+'#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Midas', item: base },
        { '@type': 'ListItem', position: 2, name: plainText(required(/<li aria-current="page">([^<]+)<\/li>/)), item: url },
      ],
    },
    {
      '@type': 'ImageObject', '@id': base+'#og-image',
      contentUrl: required(/property="og:image" content="([^"]+)"/, social),
      caption: plainText(required(/property="og:image:alt" content="([^"]+)"/, social)),
    },
    { '@type': 'Organization', '@id': base+'#prism', name: 'Prism', url: 'https://www.design-prism.com/' },
    {
      '@type': 'SoftwareApplication', '@id': base+'#app', name: 'Midas', url: base,
      applicationSubCategory: 'AI usage tracker', image: { '@id': base+'#og-image' },
      applicationCategory: 'DeveloperApplication', operatingSystem: 'macOS 14 or later',
      processorRequirements: 'Apple Silicon (arm64)', softwareVersion: required(/\/Midas-([\d.]+)-macos-arm64\.zip/),
      downloadUrl, publisher: { '@id': base+'#prism' }, isAccessibleForFree: true,
      license: 'https://github.com/enzo-prism/midas/blob/main/LICENSE',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', url: url+'#download' },
      sameAs: ['https://github.com/enzo-prism/midas'],
    },
  ];
  if (providers.length) graph.push({
    '@type': 'ItemList', '@id': url+'#directory', name: 'Supported AI providers',
    numberOfItems: providers.length,
    itemListElement: providers.map(([,id,name,description],i) => ({
      '@type': 'ListItem', position: i+1, name: plainText(name), description: plainText(description), url: url+'#'+id,
    })),
  });
  const schema = JSON.stringify({'@context':'https://schema.org','@graph': graph}).replace(/</g,'\\u003c');
  return social+'\n  <script type="application/ld+json" id="site-schema">'+schema+'</script>';
}

/** Give each visible answer a permalink and use that same address in the page's FAQ schema. */
function withAnswers(html: string) {
  const block = html.match(/<div class="faq-items"[^>]*>[\s\S]*?<\/div>/);
  if (!block) return html;
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical) throw new Error('A page with an FAQ needs a canonical URL.');

  const questions: Record<string, unknown>[] = [];
  const ids = new Set<string>();
  const rendered = block[0].replace(/<details>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g,
    (_, summary, paragraph) => {
      const name = plainText(summary);
      const slug = name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!slug || ids.has(slug)) throw new Error(`Invalid or duplicate FAQ on ${canonical}: ${name}`);
      ids.add(slug);
      const url = `${canonical}#faq-${slug}`;
      questions.push({
        '@type': 'Question', '@id': url, url, name,
        acceptedAnswer: { '@type': 'Answer', text: plainText(paragraph) },
      });
      return `<details id="faq-${slug}"><summary id="question-${slug}">${summary}</summary><p>${paragraph}</p>
        <span data-nosnippet><a class="answer-link" href="#faq-${slug}" aria-describedby="question-${slug}">Link to this answer</a></span></details>`;
    });
  if (!questions.length || questions.length !== block[0].match(/<details\b/g)?.length) {
    throw new Error(`Each FAQ on ${canonical} needs one summary and one answer paragraph.`);
  }
  const data = { '@context': 'https://schema.org', '@type': 'FAQPage', '@id': `${canonical}#faq`, url: canonical, mainEntity: questions };
  const schema = JSON.stringify(data).replace(/</g, '\\u003c');
  return html.replace(block[0], () => rendered)
    .replace('</head>', () => `  <script type="application/ld+json" id="faq-schema">${schema}</script>\n</head>`);
}

/** Draws `<i data-lucide="name">` as inline SVG, so icons are there at first paint and need no script. */
function withIcons(html: string) {
  const attributes = (values: Record<string, unknown>) => Object.entries(values).map(([key, value]) => ` ${key}="${value}"`).join('');
  return html.replace(/<i data-lucide="([a-z0-9-]+)"(?: class="([^"]*)")?><\/i>/g, (_, name: string, extra = '') => {
    const key = name.replace(/(^|-)([a-z0-9])/g, (_match, _dash, letter: string) => letter.toUpperCase());
    const icon = (lucide as unknown as Record<string, [string, Record<string, unknown>][]>)[key];
    if (!icon) throw new Error('Unknown icon: ' + name);
    return `<svg class="lucide lucide-${name}${extra && ' ' + extra}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`
      + icon.map(([tag, values]) => `<${tag}${attributes(values)}/>`).join('') + '</svg>';
  });
}

/** `<!-- @include name -->` pulls in partials/name.html; FAQ pages get generated FAQPage JSON-LD. */
function pageTemplates(): Plugin {
  return {
    name: 'midas-page-templates',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        let output = html.replace(/<!--\s*@include\s+([\w-]+)\s*-->/g, (_, name: string) => readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8').trim());
        if (output.includes('<!-- @page-metadata -->')) {
          output = output.replace('<!-- @page-metadata -->', () => pageMetadata(output));
        }
        // Each directory row has the same permalink in HTML and in the ItemList.
        output = output.replace(/(<li[^>]+id="(provider-[^"]+)"[^>]*><h3>)(.*?)(<\/h3>)/g,
          (_, start, id, title, end) => {
            const name = plainText(title).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
            return start + title + end + `<a class="provider-link" href="#${id}" aria-label="Link to ${name}" title="Link to ${name}"><i data-lucide="link"></i></a>`;
          });
        return withIcons(withAnswers(output));
      },
    },
  };
}

/** Puts each page's CSS in its HTML. The first paint then needs one request instead of three. */
function inlineStyles(): Plugin {
  return {
    name: 'midas-inline-styles',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (link, file: string) => {
        const asset = bundle?.[file];
        return asset?.type === 'asset' ? `<style>${asset.source}</style>` : link;
      }),
    },
  };
}

/** Matches Vercel's `cleanUrls`: /claude serves claude.html in dev and preview too. */
function cleanUrls(): Plugin {
  const rewrite = (directories: string[]): Connect.NextHandleFunction => (request, _response, next) => {
    const [path, query = ''] = (request.url ?? '/').split('?');
    if (path !== '/' && !/\.[a-z0-9]+$/i.test(path) && !path.startsWith('/@') && !path.startsWith('/src/') && !path.startsWith('/node_modules/')) {
      const file = `${path.replace(/\/$/, '')}.html`;
      if (directories.some(directory => existsSync(resolve(directory, `.${file}`)))) request.url = `${file}${query ? `?${query}` : ''}`;
    }
    next();
  };
  return {
    name: 'midas-clean-urls',
    configureServer(server) { server.middlewares.use(rewrite([root, resolve(root, 'public')])); },
    configurePreviewServer(server) { server.middlewares.use(rewrite([resolve(root, 'dist')])); },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [pageTemplates(), inlineStyles(), cleanUrls()],
  build: { rollupOptions: { input: pages } },
});
