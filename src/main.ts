import { mountSignal } from './signal';
import './style.css';
import './home.css';
import { initDemo } from './demo';
import {
  createIcons, Archive, CreditCard, Bell, Search, ToggleRight, MousePointer2, LayoutGrid, RotateCw, Settings, Ellipsis, ChevronDown, Ticket, ChartColumn, Wifi, BatteryFull,
  ArrowUpRight, ArrowRight, ArrowDown, Download, KeyRound, Plus, EyeOff, Network, UserX, Hash, History,
  Server, Laptop, Monitor, FileArchive, FolderOpen, Sparkles, Coins, Menu, X, Send,
} from 'lucide';
import { inject } from '@vercel/analytics';
import { mountAsciiCrown } from './ascii-crown';
import { initAnalytics, isInternalVisit } from './analytics';
import { initEngagement, trackDemo } from './engagement';
import { initAnswerLinks } from './answers';
import { initMobile } from './mobile';
initAnalytics();
// The team's own browsers (`?internal=1`) stay out of Vercel's counts.
inject({ beforeSend: event => (isInternalVisit() ? null : event) });
initEngagement();
initMobile();
initAnswerLinks();
initDemo();
createIcons({ icons: {
  Archive, CreditCard, Bell, Search, ToggleRight, MousePointer2, LayoutGrid, RotateCw, Settings, Ellipsis, ChevronDown, Ticket, ChartColumn, Wifi, BatteryFull,
  ArrowUpRight, ArrowRight, ArrowDown, Download, KeyRound, Plus, EyeOff, Network, UserX, Hash, History,
  Server, Laptop, Monitor, FileArchive, FolderOpen, Sparkles, Coins, Menu, X, Send,
} });

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
// Illustrative DGX Spark daily tokens. Days before collection started stay unpriced stubs, not zeros.
$('#spark-bars').innerHTML = Array.from({ length: 30 }, (_, day) => day < 4
  ? '<i class="none"></i>'
  : `<i style="--h:${Math.round(28 + 60 * Math.abs(Math.sin(day * 1.7)) * (0.55 + day / 60))}%;transition-delay:${day * 18}ms"></i>`).join('');

// Cursor-follow glow on cards.
document.querySelectorAll<HTMLElement>('.card').forEach(card => card.addEventListener('pointermove', event => {
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  card.style.setProperty('--my', `${event.clientY - rect.top}px`);
}));

// ---------------------------------------------------------------------------------------------
// Menu-bar modes: auto-advances with a progress underline until a visitor picks one.
const captions: Record<string, string> = {
  minimal: 'Only the amount for your selected period.',
  compact: 'The amount and the monthly change when coverage matches.',
  live: 'Your total and up to two provider readings.',
  orbit: 'Your total, plus one ring for your favorite’s weekly allowance.',
  ledger: 'Just the number. The menu bar stays quiet.',
  focus: 'One provider’s remaining quota, pinned.',
  constellation: 'Up to three readings. A dash when there’s no quota.',
};
const modesStage = $('.modes-stage');
const modeView = $('#mode-view');
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]:is(button)')];
function selectMode(mode: string) {
  tabs.forEach(tab => {
    tab.setAttribute('aria-selected', String(tab.dataset.mode === mode));
    tab.tabIndex = tab.dataset.mode === mode ? 0 : -1;
  });
  modeView.dataset.mode = mode;
  const caption = $('#mode-caption');
  caption.textContent = captions[mode];
  caption.style.animation = 'none';
  void caption.offsetWidth;
  caption.style.animation = '';
}
tabs.forEach((tab, index) => {
  // Auto-advance calls selectMode directly, so every click here is the visitor's (keyboard arrows included).
  tab.addEventListener('click', () => { modesStage.classList.add('is-paused'); selectMode(tab.dataset.mode!); trackDemo('menu_bar_mode', tab.dataset.mode!); });
  tab.addEventListener('keydown', event => {
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!offset) return;
    const next = tabs[(index + offset + tabs.length) % tabs.length];
    next.focus(); next.click();
  });
  tab.querySelector('.tab-progress')!.addEventListener('animationend', () => {
    if (!modesStage.classList.contains('is-paused')) selectMode(tabs[(index + 1) % tabs.length].dataset.mode!);
  });
});
selectMode('orbit');
const syncModesMotion = () => modesStage.classList.toggle('is-paused', reduceMotion.matches || modesStage.classList.contains('is-paused'));
reduceMotion.addEventListener('change', syncModesMotion);
syncModesMotion();
modesStage.addEventListener('focusin', () => modesStage.classList.add('is-paused'));
const privacy = $<HTMLButtonElement>('#privacy-toggle');
privacy.addEventListener('click', () => {
  const on = privacy.getAttribute('aria-pressed') !== 'true';
  privacy.setAttribute('aria-pressed', String(on));
  modeView.classList.toggle('is-private', on);
  trackDemo('spend_privacy', on ? 'on' : 'off');
});

// ---------------------------------------------------------------------------------------------
// Scroll reveal, live bits on entry, sticky-header state, and active-section nav.
const revealTargets = document.querySelectorAll<HTMLElement>('[data-reveal]');
const enter = (target: HTMLElement) => {
  if (target.classList.contains('in-view')) return;
  target.classList.add('in-view');
};
const revealer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    // Anything already scrolled past (e.g. after a nav jump) is shown immediately rather than left blank.
    if (!entry.isIntersecting && entry.boundingClientRect.bottom > 0) continue;
    enter(entry.target as HTMLElement);
    revealer.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
document.documentElement.classList.add('with-reveals');
revealTargets.forEach(target => revealer.observe(target));
window.addEventListener('scroll', () => {
  $('.header-shell').classList.toggle('is-scrolled', window.scrollY > 8);
  for (const target of revealTargets) if (!target.classList.contains('in-view') && target.getBoundingClientRect().bottom < 0) enter(target);
}, { passive: true });

const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('.header nav a[href^="#"]')];
const sections = navLinks.map(link => document.querySelector<HTMLElement>(link.hash)).filter((section): section is HTMLElement => section !== null);
const spotter = new IntersectionObserver(entries => {
  const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (!visible) return;
  for (const link of navLinks) {
    if (link.hash === `#${visible.target.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-40% 0px -50% 0px', threshold: [0, 0.2, 0.5] });
sections.forEach(section => spotter.observe(section));

const cleanup = mountAsciiCrown($<HTMLCanvasElement>('#ascii-crown'));
window.addEventListener('pagehide', event => { if (!event.persisted) cleanup(); });

// Suspend decorative motion when the element is off screen or the tab is hidden.
const motionTargets = document.querySelectorAll<HTMLElement>('.provider-track, .sync-diagram, .update-sheet, .brand, .modes-stage, .workspace, .panel, .card');
const motionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.classList.toggle('offscreen', !entry.isIntersecting);
  }
  updateMotion();
});
function updateMotion() {
  document.body.classList.toggle('background-tab', document.hidden);
  const diagram = $<SVGSVGElement>('.sync-lines');
  if (document.hidden || reduceMotion.matches || diagram.closest('.offscreen')) diagram.pauseAnimations();
  else diagram.unpauseAnimations();
}
motionTargets.forEach(target => motionObserver.observe(target));
document.addEventListener('visibilitychange', updateMotion);
reduceMotion.addEventListener('change', updateMotion);
updateMotion();
mountSignal($<HTMLCanvasElement>('.signal'));
