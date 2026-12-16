// Entry for the static content pages (provider trackers, providers, AI spend, 404). The homepage's
// demo stays in main.ts. The signal field is shared.
import { mountSignal } from './signal';
import './style.css';
import './pages.css';
import {
  createIcons, ArrowUpRight, ArrowDown, ArrowRight, Download, Gauge, Timer, Users, Coins, ShieldCheck, History,
  KeyRound, Terminal, FileText, Globe, Ticket, Layers, Receipt, ChartColumn, CircleSlash, Scale, Cpu, Plus, Pin,
  RefreshCcw, Crown, RotateCw, Settings, Ellipsis, LayoutGrid, Network, Eye, Menu, X, Send,
} from 'lucide';
import { inject } from '@vercel/analytics';
import { initAnalytics, isInternalVisit } from './analytics';
import { initEngagement } from './engagement';
import { initMobile } from './mobile';

initAnalytics();
inject({ beforeSend: event => (isInternalVisit() ? null : event) });
initEngagement();
initMobile();
const field = document.querySelector<HTMLCanvasElement>('canvas.hero-glow');
if (field) mountSignal(field);
createIcons({ icons: {
  ArrowUpRight, ArrowDown, ArrowRight, Download, Gauge, Timer, Users, Coins, ShieldCheck, History, KeyRound, Terminal,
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
  const groups = document.querySelectorAll<HTMLElement>('.ptable');
  const update = () => {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const group of groups) {
      const rows = [...group.querySelectorAll('li')];
      for (const row of rows) {
        row.hidden = !row.textContent!.toLowerCase().includes(query);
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
  search.oninput = update;
  update();
}
