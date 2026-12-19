// Entry for the static content pages (provider trackers, directory, guides, AI spend, 404). The homepage's
// demo stays in main.ts. The signal field is shared.
import { mountSignal } from './signal';
import './style.css';
import './pages.css';
import {
  createIcons, ArrowUpRight, ArrowDown, ArrowRight, Download, Gauge, Timer, Users, Coins, ShieldCheck, History,
  Link, KeyRound, Terminal, FileText, Globe, Ticket, Layers, Receipt, ChartColumn, CircleSlash, Scale, Cpu, Plus, Pin,
  RefreshCcw, Crown, RotateCw, Settings, Ellipsis, LayoutGrid, Network, Eye, Menu, X, Send,
} from 'lucide';
import { inject } from '@vercel/analytics';
import { initAnalytics, isInternalVisit } from './analytics';
import { initEngagement } from './engagement';
import { initAnswerLinks } from './answers';
import { initMobile } from './mobile';

initAnalytics();
inject({ beforeSend: event => (isInternalVisit() ? null : event) });
initEngagement();
initMobile();
initAnswerLinks();
const field = document.querySelector<HTMLCanvasElement>('canvas.hero-glow');
if (field) mountSignal(field);
createIcons({ icons: {
  ArrowUpRight, ArrowDown, ArrowRight, Download, Gauge, Timer, Users, Coins, ShieldCheck, History, Link, KeyRound, Terminal,
  FileText, Globe, Ticket, Layers, Receipt, ChartColumn, CircleSlash, Scale, Cpu, Plus, Pin, RefreshCcw, Crown,
  RotateCw, Settings, Ellipsis, LayoutGrid, Network, Eye, Menu, X, Send,
} });

// The header marks the page you are on.
const here = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
document.querySelectorAll<HTMLAnchorElement>('.header nav a, .footer-links a, .related a').forEach(link => {
  if (link.origin === location.origin && link.pathname.replace(/\.html$/, '') === here) link.setAttribute('aria-current', 'page');
});

const header = document.querySelector<HTMLElement>('.header-shell');
const syncHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', syncHeader, { passive: true });
syncHeader();

// Keep the complete, indexable list in the HTML. Search stays on this device.
const search = document.querySelector<HTMLInputElement>('#find-provider');
if (search) {
  search.closest<HTMLElement>('.provider-search')!.hidden = false;
  const groups = document.querySelectorAll<HTMLElement>('.ptable');
  const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const update = () => {
    const query = normalize(search.value);
    const words = query.split(' ');
    let count = 0;
    for (const group of groups) {
      const rows = [...group.querySelectorAll('li')];
      for (const row of rows) {
        const text = normalize(row.textContent!);
        row.hidden = !words.every(word => text.includes(word));
        if (!row.hidden) count++;
      }
      const title = group.previousElementSibling as HTMLElement;
      title.hidden = group.hidden = rows.every(row => row.hidden);
      title.querySelector<HTMLElement>('span')!.hidden = !!query;
    }
    document.querySelector<HTMLElement>('.group-jump')!.hidden = !!query;
    document.querySelector('output')!.textContent = count
      ? count + (count === 1 ? ' provider' : ' providers') : 'No matches. Try a different provider or feature.';
  };
  const revealProvider = () => {
    const provider = document.getElementById(location.hash.slice(1));
    if (provider?.matches('.ptable li[hidden]')) {
      search.value = '';
      update();
      provider.scrollIntoView({ behavior: 'instant' });
    }
  };
  window.addEventListener('hashchange', revealProvider);
  search.oninput = update;
  update();
  revealProvider();
}

// The website calculator uses the same daily/hourly boundary as the app's Limits view.
const pace = document.querySelector<HTMLElement>('#pace');
if (pace) {
  const remaining = pace.querySelector<HTMLInputElement>('#remaining')!;
  const hours = pace.querySelector<HTMLInputElement>('#hours')!;
  const result = document.querySelector<HTMLOutputElement>('#even-pace')!;
  const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  function calculate() {
    const left = remaining.valueAsNumber;
    const duration = hours.valueAsNumber;
    const daily = duration >= 24;
    const rate = left * (daily ? 24 : 1) / duration;
    const time = duration % 24 === 0
      ? duration/24 + (duration === 24 ? ' day' : ' days')
      : duration + (duration === 1 ? ' hour' : ' hours');
    document.getElementById('remaining-label')!.textContent = left+'%';
    document.getElementById('hours-label')!.textContent = duration+' h';
    result.textContent = format.format(rate)+'% per '+(daily ? 'day' : 'hour');
    document.getElementById('pace-description')!.textContent = left+'% of the original allowance over '+time+'.';
  }
  pace.hidden = false;
  pace.addEventListener('input', calculate);
  calculate();
}

// Match Value in Midas. Keep the inputs out of URLs, storage and analytics.
const plan = document.querySelector<HTMLElement>('.plan-tool');
if (plan) {
  const estimate = plan.querySelector<HTMLInputElement>('#estimate')!;
  const price = plan.querySelector<HTMLInputElement>('#price')!;
  const partial = plan.querySelector<HTMLInputElement>('#partial')!;
  const result = plan.querySelector<HTMLOutputElement>('#ratio')!;
  const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  const calculate = () => {
    const ratio = estimate.valueAsNumber / price.valueAsNumber;
    if (partial.checked) result.textContent = 'Partial estimate';
    else if (!estimate.validity.valid) result.textContent = 'Check estimate';
    else if (!price.validity.valid || !Number.isFinite(ratio)) result.textContent = 'Check price';
    else result.textContent = ratio > 0 && ratio < 0.01 ? '<0.01×' : format.format(ratio) + '×';
  };
  plan.addEventListener('input', calculate);
  calculate();
  plan.hidden = false;
}
