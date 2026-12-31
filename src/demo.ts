import { createElement, Ticket } from 'lucide';
import { trackDemo } from './engagement';

// One synthetic snapshot. Store amounts in cents so the tiles, legend and totals agree.
const providers = [
  { key: 'codex', name: 'Codex', icon: 'codex.svg', color: '#29edbd', cost: [18640, 30975], tokens: [882, 1440] },
  { key: 'claude', name: 'Claude', icon: 'claude.svg', color: '#ff905a', cost: [14275, 22130], tokens: [660, 1043] },
  { key: 'cursor', name: 'Grok Bot', icon: 'grok-bot.png', color: '#c18cff', cost: [4280, 7120], tokens: [160, 411] },
  { key: 'meta', name: 'Meta', icon: 'meta.svg', color: '#40dbff', cost: [1940, 3120], tokens: [140, 74] },
];
const windows = [
  { provider: 0, label: 'Weekly', account: 'Personal', left: 72, hours: 72 },
  { provider: 1, label: '5-hour', left: 58, hours: 2 + 14 / 60 },
  { provider: 1, label: 'Weekly', left: 81, hours: 96 },
  { provider: 2, label: 'First-party models', left: 64, hours: 216 },
  { provider: 2, label: 'Other Models', left: 88, hours: 216 },
  { provider: 2, label: 'Grok Bot weekly', left: 9, hours: 36 },
  { provider: 0, label: 'Weekly', account: 'Work', left: 31, hours: 120 },
];
type Reading = typeof windows[number];
const ticket = createElement(Ticket, { class: 'lucide lucide-ticket', 'aria-hidden': 'true' }).outerHTML;
const money = (cents: number) => '$' + (cents / 100).toFixed(2);
const $ = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const logo = (i: number) => `<img class="mark-${providers[i].key} preserve-color" src="/providers/${providers[i].icon}" alt=""/>`;
const bar = (w: Reading) => `<div class="pbar${w.left <= 10 ? ' low' : ''}" style="--ink:${w.left <= 10 ? '#ff7f78' : providers[w.provider].color}"><span style="--fill:${w.left}%"></span></div>`;
function duration(hours: number) {
  const days = Math.floor(hours / 24), h = Math.floor(hours % 24), m = Math.round(hours % 1 * 60);
  return [days && days+'d', h && h+'h', m && m+'m'].filter(Boolean).join(' ');
}
function reading(w: Reading, label = w.label) {
  return `<div><div class="allowance">${label}<b>${w.left}% left</b></div>${bar(w)}${w.account && label === w.account ? w.label + ' · ' : ''}Resets in ${duration(w.hours)}</div>`;
}
function buttons(selector: string, active: HTMLElement, root: ParentNode = document) {
  root.querySelectorAll(selector).forEach(item => item.setAttribute('aria-pressed', String(item === active)));
}

// The sample snapshot is from Saturday, Dec 12, 2026 at 9 am, in the same week as Overview.
const resetDay = (w: Reading) => Math.floor((9 + w.hours) / 24);
const resetDays = ['Today', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function initLimits(root: HTMLElement, compact: boolean) {
  const controls = compact ? root : $('.limit-controls', root);
  controls.insertAdjacentHTML('afterbegin', `<div class="switch" role="group" aria-label="Sort limits">
    ${['Next reset', 'Least left', 'Most left'].map((name, i) => `<button aria-pressed="${!i}">${name}</button>`).join('')}
  </div>`);
  if (compact) root.insertAdjacentHTML('beforeend', '<div class="limit-list"></div>');
  const filter = root.querySelector('input');
  const label = (w: Reading) => providers[w.provider].name + (w.account ? ' · ' + w.account : '');
  const week = root.querySelector<HTMLElement>('.reset-week');
  let order = 0, scope = 'all';
  if (week) {
    $('.reset-days', week).innerHTML = resetDays.map((day, i) =>
      `<button data-scope="${i}"><span>${day}</span><i></i><b></b></button>`).join('');
    week.querySelectorAll('button').forEach(button => button.onclick = () => {
      scope = scope === button.dataset.scope ? 'all' : button.dataset.scope!;
      render();
    });
  }

  function updateWeek(week: HTMLElement, matches: Reading[]) {
    const low = matches.filter(w => w.left <= 10);
    const visible = matches.filter(w => resetDay(w) < 7);
    $('.reset-summary span', week).textContent = `${visible.length} reset${visible.length === 1 ? '' : 's'}`;
    $('[data-scope="all"]', week).textContent = 'All · ' + matches.length;
    $('[data-scope="low"]', week).textContent = 'Low · ' + low.length;
    week.querySelectorAll<HTMLButtonElement>('.reset-days button').forEach((button, i) => {
      const resets = visible.filter(w => resetDay(w) === i);
      const count = resets.length;
      button.disabled = !count;
      button.setAttribute('aria-label', `${resetDays[i]}, Dec ${12 + i}, ${count} reset${count === 1 ? '' : 's'}`);
      $('b', button).textContent = String(count);
      $('i', button).style.background = count ? providers[resets[0].provider].color : '';
    });
    buttons('button', $(`[data-scope="${scope}"]`, week), week);
    if (scope === 'all') return matches;
    if (scope === 'low') return low;
    return visible.filter(w => resetDay(w) === Number(scope));
  }

  function render() {
    const query = filter?.value.trim().toLowerCase() ?? '';
    const matches = windows.filter(w => (label(w) + ' ' + w.label).toLowerCase().includes(query));
    const result = week ? updateWeek(week, matches) : matches;
    result.sort((a, b) => order === 0 ? a.hours - b.hours : order === 1 ? a.left - b.left : b.left - a.left);
    $('.limit-list', root).innerHTML = result.map(w => {
      const daily = w.hours >= 24;
      const rate = w.hours < 1 ? '—' : (w.left * (daily ? 24 : 1) / w.hours).toFixed(1) + (daily ? '% / day' : '% / hour');
      return `<div class="limit-row" style="--ink:${providers[w.provider].color}">${logo(w.provider)}<div><b>${label(w)}</b><small>${w.label}</small></div>
        <div>${w.left}% left${bar(w)}</div>${compact ? '' : '<div>' + rate + '<small>Even pace</small></div>'}
        <div>${duration(w.hours)}<small>to reset</small></div></div>`;
    }).join('') || '<p role="status">No matching limits</p>';
  }
  controls.querySelectorAll('button').forEach((button, i) => button.onclick = () => {
    order = i;
    buttons('button', button, controls);
    render();
    trackDemo('sort_limits', button.textContent!);
  });
  filter?.addEventListener('input', () => { scope = 'all'; render(); });
  render();
}

export function initUsage() {
  const periods = ['This month', 'Last 30 days'];
  let period = 0, pinned = -1;
  const rows = $('#usage-rows');
  rows.innerHTML = providers.map((p, i) => {
    const meters = windows.filter(w => w.provider === i);
    return `<li class="prow" data-row="${p.key}">
      <div class="prow-head">${logo(i)}<span>${p.name}</span>
        ${i === 0 ? '<span class="banked" title="Illustrative: 1 reset credit held; none apply to current limits right now">' + ticket + ' 1 available</span>' : ''}
        <b data-spend="${p.key}"></b></div>
      ${meters.length ? '<div class="readings">' + meters.map(w => reading(w,w.account ?? w.label)).join('') + '</div>' : '<div class="prow-meta">Recorded activity · no reported limit</div>'}
    </li>`;
  }).join('');
  const legend = $('.share-legend');
  legend.innerHTML = providers.map(p => `<li><button aria-pressed="false" style="--ink:${p.color}">${p.name}<b></b></button></li>`).join('');
  const keys = [...legend.querySelectorAll('button')];
  $('#sidebar-list').innerHTML = providers.map((p,i) =>
    `<button style="--ink:${p.color}" aria-label="Inspect ${p.name} in Overview">${logo(i)}${p.name}</button>`).join('');
  $('#tiles').innerHTML = providers.map((p,i) => {
    const meters = windows.filter(w => w.provider === i);
    return `<div class="tile" style="--ink:${p.color}">
      <div class="tile-name">${logo(i)}${p.name}<b></b></div>
      ${meters.length ? meters.map(w => reading(w,w.account ?? w.label)).join('') :
        '<p>Recorded activity</p><strong id="meta-tokens"></strong><p>No reported limit</p>'}
    </div>`;
  }).join('');
  const tiles = [...document.querySelectorAll<HTMLElement>('.tile')];
  const total = () => providers.reduce((n, p) => n + p.cost[period], 0);
  const percentage = (i: number) => 100 * providers[i].cost[period] / total();
  function paint() {
    const sum = total();
    $('#period-name').textContent = $('#overview-period span').textContent = periods[period];
    $('#panel-total').textContent = $('#overview-total').textContent = money(sum);
    const tokens = (providers.reduce((n, p) => n + p.tokens[period], 0) / 10).toFixed(1) + 'M';
    $('#panel-tokens').textContent = tokens;
    $('#overview-tokens').textContent = tokens + ' tokens';
    $('#meta-tokens').textContent = (providers[3].tokens[period]/10).toFixed(1) + 'M tokens';
    $('#orbit-spend').textContent = '$' + Math.floor(sum / 100);
    let offset = 0;
    const arcs = providers.map((p, i) => {
      const fraction = percentage(i);
      $("[data-spend=" + p.key + "]").textContent = $('.tile-name b',tiles[i]).textContent = money(p.cost[period]);
      $('b', keys[i]).textContent = fraction.toFixed(1) + '%';
      const arc = `<circle cx="60" cy="60" r="51" fill="none" pathLength="100" stroke="currentColor" stroke-width="12" stroke-dasharray="${fraction - .75} 100" stroke-dashoffset="${-offset}" />`;
      offset += fraction;
      return arc;
    });
    $('.share-ring svg').innerHTML = $('.mini-ring svg').innerHTML = arcs.join('');
    $('.mini-ring b').innerHTML = logo(0) + percentage(0).toFixed(1) + '%';
    document.querySelectorAll<SVGCircleElement>('.share-ring circle').forEach((arc,i) => {
      arc.style.color = providers[i].color;
      arc.onpointerenter = e => { if(e.pointerType === 'mouse') highlight(i); };
      arc.onpointerleave = () => highlight(pinned);
      arc.onclick = () => pin(i);
    });
    highlight(pinned);
  }
  function highlight(index: number) {
    const current = Math.max(0, index);
    const provider = providers[current];
    $('#ring-label').innerHTML = logo(current) + '<b>' + percentage(current).toFixed(1) + '%</b>' + money(provider.cost[period]);
    $('#ring-label').style.setProperty('--ink',provider.color);
    document.querySelectorAll('.share-ring circle').forEach((part, i) => {
      part.setAttribute('stroke-width', index === i ? '15' : '12');
      keys[i].setAttribute('aria-pressed', String(pinned === i));
      keys[i].classList.toggle('selected', current === i);
      tiles[i].classList.toggle('selected', index === i);
    });
  }
  function pin(i: number) {
    pinned = pinned === i ? -1 : i;
    highlight(pinned);
    trackDemo('provider_share', providers[i].key);
  }
  keys.forEach((button, i) => {
    button.onpointerenter = event => { if (event.pointerType === 'mouse' && matchMedia('(hover:hover)').matches) highlight(i); };
    button.onfocus = () => { if(button.matches(':focus-visible')) highlight(i); };
    button.onpointerleave = button.onblur = () => highlight(pinned);
    button.onclick = () => pin(i);
  });
  document.querySelectorAll<HTMLButtonElement>('#sidebar-list button').forEach((button, i) => {
    button.onclick = () => {
      $('[data-view="overview"]').click();
      pinned = i;
      highlight(i);
    };
  });
  paint();
  $('.app-name').onclick = () => $('[data-view="overview"]').click();
  const stage = $('#stage'), panel = $('#panel'), toggle = $('#orbit-item');
  toggle.onclick = () => {
    const open = panel.classList.toggle('is-open');
    panel.inert = !open;
    toggle.setAttribute('aria-expanded', String(open));
    trackDemo('menu_bar', open ? 'open' : 'close');
  };
  $('#overview-period').onclick = $('#period-button').onclick = () => {
    period = 1 - period;
    paint();
    trackDemo('period', periods[period]);
  };
  document.querySelectorAll<HTMLButtonElement>('[data-panel]').forEach(button => button.onclick = () => {
    const limits = button.dataset.panel === 'limits';
    buttons('[data-panel]', button);
    $('#limits').hidden = !limits;
    $('#usage').hidden = limits;
    $('.panel-foot [data-open="limits"]').hidden = !limits;
    $('.panel-foot [data-open="history"]').hidden = limits;
    trackDemo('panel', button.dataset.panel!);
  });

  // Preview the alternate period once, only while visible. Never override a visitor's choice.
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, stopped = false, timer = 0;
  function preview() {
    clearTimeout(timer);
    const play = visible && !stopped && !document.hidden && !motion.matches;
    stage.classList.toggle('is-playing', play);
    if (play) timer = window.setTimeout(() => {
      period = 1 - period;
      paint();
      if (!period) stopped = true;
      preview();
    }, 7500);
  }
  const stop = () => { stopped = true; preview(); };
  stage.addEventListener('pointerdown', stop);
  stage.addEventListener('focusin', stop);
  $('.explorer').addEventListener('focusin', stop);
  $('.explorer').addEventListener('pointerdown', stop);
  document.querySelectorAll('[data-open]').forEach(link => link.addEventListener('click',stop));
  motion.addEventListener('change', preview);
  document.addEventListener('visibilitychange', preview);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .5;
    preview();
  }, { threshold: .5 }).observe(stage);
}

// History and Overview share one distribution so the seven-day plot agrees with daily history.
const weights = [10, 6, 14, 8, 18, 12, 7, 4, 17, 13, 9, 15];
const totalWeight = weights.reduce((a, b) => a + b);
function amount(i: number, d: number, metric: 'tokens'|'cost', previous = false) {
  const weight = weights[(d + i * 3 + (previous ? 4 : 0) + (metric === 'tokens' ? i : 0)) % weights.length];
  return providers[i][metric][0] * weight / totalWeight * (previous ? .89 : 1);
}
function initActivity() {
  const days = Array.from({length:7}, (_,j) => {
    const values = providers.map((_,i) => amount(i,j+5,'tokens'));
    return {values, total: values.reduce((a,b) => a+b)};
  });
  const peak = Math.max(...days.map(day => day.total));
  const display = (n: number) => (n/10).toFixed(1)+'M';
  const week = days.reduce((sum,d) => sum+d.total,0);
  $('#today').textContent = display(days[6].total);
  $('#today-cost').textContent = money(providers.reduce((sum,_,i) => sum+amount(i,11,'cost'),0))+' est.';
  $('.week').innerHTML = days.map(({total,values},j) =>
    `<button aria-label="Dec ${j+6}, ${display(total)} tokens"><span style="--delay:${100+j*65}ms">${values.map((v,i) =>
      `<i style="height:${100*v/peak}%;background:${providers[i].color}"></i>`).join('')}</span>${'SMTWTFS'[j]}</button>`
  ).join('');
  let selected = -1;
  const daysUI = [...document.querySelectorAll<HTMLButtonElement>('.week button')];
  function show(i: number) {
    daysUI.forEach((b,j) => b.setAttribute('aria-pressed',String(selected===j)));
    $('#daily-detail').innerHTML = i < 0
      ? 'Last 7 days<strong>'+display(week)+'</strong><small>7 days recorded</small>'
      : 'Dec '+(i+6)+'<strong>'+display(days[i].total)+'</strong><small>tokens</small>';
  }
  daysUI.forEach((b,i) => {
    b.onpointerenter = e => { if(e.pointerType === 'mouse') show(i); };
    b.onfocus = () => show(i);
    b.onpointerleave = b.onblur = () => show(selected);
    b.onclick = () => { selected = selected === i ? -1 : i; show(selected); };
  });
  show(-1);
  return display(week);
}

function initHistory() {
  const picker = $<HTMLSelectElement>('#history-provider');
  providers.forEach(p => picker.add(new Option(p.name, p.key)));
  const chart = $('#chart');
  const gaps = [2, 7];
  let metric: 'cost' | 'tokens' = 'cost', day = 11;
  function render() {
    const values = (previous: boolean) => weights.map((_, d) => {
      return providers.reduce((n, p, i) => {
        if (picker.value && p.key !== picker.value) return n;
        return n + amount(i,d,metric,previous);
      }, 0);
    });
    const current = values(false), prior = values(true).map((v, i) => gaps.includes(i) ? null : v);
    const format = (v: number | null) => v == null ? '—' : metric === 'cost' ? money(v) : (v/10).toFixed(1) + 'M tokens';
    const max = Math.max(...current, ...prior.map(v => v ?? 0));
    const detail = (i: number) => `Dec ${i+1} · ${format(current[i])}   /   Nov ${i+1} · ${format(prior[i])}`;
    chart.innerHTML = current.map((value, i) =>
      `<button class="col${prior[i] == null ? ' missing' : ''}" aria-label="${detail(i)}">
        <i style="height:${100*value/max}%"></i><i style="height:${100*(prior[i] ?? 0)/max}%"></i><span>${i+1}</span></button>`).join('');
    const columns = [...chart.querySelectorAll('button')];
    function select(i: number) {
      day = i;
      columns.forEach((col, j) => col.setAttribute('aria-pressed', String(i === j)));
      $('#day-detail').textContent = detail(i);
    }
    columns.forEach((col, i) => {
      col.onpointerenter = e => { if (e.pointerType === 'mouse') $('#day-detail').textContent = detail(i); };
      col.onpointerleave = () => $('#day-detail').textContent = detail(day);
      col.onclick = () => select(i);
    });
    const sum = providers.reduce((total,p) => total + p[metric][0],0);
    $('#history-mix').innerHTML = providers.map(p => {
      if (picker.value && picker.value !== p.key) return '';
      const share = (100*p[metric][0]/sum).toFixed(1)+'%';
      return `<div style="--ink:${p.color}">${p.name} <b>${share}</b>
        <div class="pbar"><span style="--fill:${share}"></span></div></div>`;
    }).join('');
    select(day);
  }
  picker.onchange = render;
  document.querySelectorAll<HTMLButtonElement>('[data-metric]').forEach(button => button.onclick = () => {
    metric = button.dataset.metric === 'cost' ? 'cost' : 'tokens';
    buttons('[data-metric]', button);
    render();
    trackDemo('chart_metric', metric);
  });
  render();
}

export function initDemo() {
  initUsage();
  $('#accounts').innerHTML = windows.filter(w => w.account).map(w => reading(w, 'Codex · ' + w.account)).join('');
  initLimits($('#limits'), true);
  initLimits($('#limits-view'), false);
  initHistory();
  const week = initActivity();
  const examples = [
    'Grok Bot weekly limit · 9% left. Resets in 1d 12h.',
    'Weekly recap · '+week+' tokens over 7 recorded days.',
  ];
  $('#notification').textContent = examples[0];
  document.querySelectorAll<HTMLButtonElement>('[data-alert]').forEach((b,i) => b.onclick = () => {
    buttons('[data-alert]',b);
    $('#notification').textContent = examples[i];
  });
  const plan = $<HTMLInputElement>('#plan');
  const selection = $<HTMLSelectElement>('#value-provider');
  providers.forEach(p => selection.add(new Option(p.name,p.key)));
  const compare = () => {
    const price = plan.valueAsNumber;
    const value = providers[selection.selectedIndex].cost[0];
    const valid = price > 0 && plan.validity.valid;
    $('#ratio').textContent = valid ? (value / 100 / price).toFixed(2) + '× plan price' : 'Enter a positive price';
    $('#price-bars').innerHTML = valid ? [value,price*100].map((cents,i) =>
      `<div class="allowance">${i?'Plan price':'Estimated API value'}<b>${money(cents)}</b></div><div class="pbar" style="--ink:${i?'#aaa':providers[selection.selectedIndex].color}"><span style="--fill:${cents/Math.max(value,price*100)*100}%"></span></div>`).join('') : '';
  };
  plan.addEventListener('input', compare);
  selection.onchange = compare;
  compare();
  document.querySelectorAll<HTMLElement>('[data-open], [data-view]').forEach(control => control.onclick = () => {
    const name = control.dataset.open ?? control.dataset.view!;
    const tab = $(`[data-view="${name}"]`);
    buttons('[data-view]', tab);
    document.querySelectorAll<HTMLElement>('.window-view').forEach(view => view.hidden = view.id !== name + '-view');
    if (control.dataset.open) tab.focus({ preventScroll: true });
    trackDemo('window', name);
  });
}
