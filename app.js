import { TICKETS } from './tickets.js?v=d2895e3';

const $ = (id) => document.getElementById(id);
const fmtDate = (iso, opts) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', opts ?? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function evaluate(ticket, draw) {
  const hits = ticket.numbers.filter((n) => draw.numbers.includes(n));
  const sz = ticket.superzahl != null && ticket.superzahl === draw.superNumber;
  return { hits, count: hits.length, sz };
}

function label({ count, sz }) {
  if (count === 0) return 'Keine Treffer';
  return `${count} Richtige${sz ? ' + SZ' : ''}`;
}

// Gewinn ab 2 Richtige + Superzahl oder 3 Richtige
const isWin = ({ count, sz }) => count >= 3 || (count === 2 && sz);

function ball(n, { cls = '', delay = 0 } = {}) {
  const el = document.createElement('span');
  el.className = `ball ${cls}`;
  el.style.setProperty('--delay', `${delay}ms`);
  el.innerHTML = `<b>${n}</b>`;
  return el;
}

function renderCurrent(draw) {
  $('drawDate').textContent = `Ziehung vom ${fmtDate(draw.date)}`;

  const balls = $('mainBalls');
  balls.replaceChildren();
  // Zahlen aufsteigend sortiert, dann die Superzahl
  [...draw.numbers].sort((a, b) => a - b).forEach((n, i) => balls.append(ball(n, { cls: 'roll', delay: i * 280 })));
  const sz = ball(draw.superNumber, { cls: 'roll super', delay: 6 * 280 + 200 });
  sz.title = 'Superzahl';
  balls.append(sz);

  const results = TICKETS.map((t) => evaluate(t, draw));
  const bestR = [...results].sort((a, b) => b.count - a.count || b.sz - a.sz)[0];
  const best = bestR.count;
  const wins = results.filter(isWin).length;
  $('summary').innerHTML = wins
    ? `<strong>${wins} Reihe${wins > 1 ? 'n' : ''} mit Gewinn!</strong> Bestes Ergebnis: ${label(bestR)}`
    : best > 0 ? `Bestes Ergebnis: ${label(bestR)}` : 'Diesmal leider kein Treffer';

  const wrap = $('tickets');
  wrap.replaceChildren();
  TICKETS.forEach((t, i) => {
    const r = results[i];
    const row = document.createElement('div');
    row.className = `row${isWin(r) ? ' win' : ''}`;
    row.style.setProperty('--delay', `${1900 + i * 70}ms`);
    const balls = document.createElement('div');
    balls.className = 'balls row-balls';
    t.numbers.forEach((n) => balls.append(ball(n, { cls: draw.numbers.includes(n) ? 'hit' : 'plain' })));
    row.innerHTML = `<span class="row-no">${i + 1}.</span>`;
    row.append(balls);
    row.insertAdjacentHTML('beforeend', `<span class="badge c${r.count}">${r.count}${r.sz && r.count ? '<small>+SZ</small>' : ''}</span>`);
    wrap.append(row);
  });
  const szT = TICKETS.find((t) => t.superzahl != null)?.superzahl;
  if (szT != null) {
    const hit = szT === draw.superNumber;
    const row = document.createElement('div');
    row.className = `row sz-row${hit ? ' win' : ''}`;
    row.style.setProperty('--delay', `${1900 + TICKETS.length * 70}ms`);
    const balls = document.createElement('div');
    balls.className = 'balls row-balls';
    balls.append(ball(szT, { cls: hit ? 'hit' : 'plain' }));
    row.innerHTML = '<span class="row-no">SZ</span>';
    row.append(balls);
    row.insertAdjacentHTML('beforeend', `<span class="badge ${hit ? 'c1' : 'c0'}">${hit ? '✓' : '–'}</span>`);
    wrap.append(row);
  }
}

function renderHistory(draws) {
  const wrap = $('history');
  wrap.replaceChildren();
  draws.forEach((draw) => {
    const results = TICKETS.map((t) => evaluate(t, draw));
    const item = document.createElement('article');
    item.className = 'hist';
    const balls = document.createElement('div');
    balls.className = 'balls small';
    [...draw.numbers].sort((a, b) => a - b).forEach((n) => balls.append(ball(n)));
    balls.append(ball(draw.superNumber, { cls: 'super' }));

    item.innerHTML = `<h2>${fmtDate(draw.date, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</h2>`;
    item.append(balls);

    const chips = document.createElement('ul');
    chips.className = 'chips';
    chips.innerHTML = results.map((r, i) => `
      <li class="c${r.count}${isWin(r) ? ' win' : ''}" title="${TICKETS[i].name}: ${label(r)}">
        <span>R${i + 1}</span><b>${r.count}${r.sz ? '+' : ''}</b>
      </li>`).join('');
    item.append(chips);
    wrap.append(item);
  });
}

function showView() {
  const view = location.hash === '#verlauf' ? 'verlauf' : 'aktuell';
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== `view-${view}`));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
  window.scrollTo(0, 0);
}

const fmtStamp = (iso) =>
  new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function load() {
  const btn = $('refresh');
  btn.classList.add('spin');
  btn.disabled = true;
  try {
    const res = await fetch(`data/draws.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const { draws, updated } = await res.json();
    if (!draws?.length) throw new Error('leer');
    renderCurrent(draws[0]);
    renderHistory(draws);
    $('updated').textContent = `Zahlen zuletzt aktualisiert: ${fmtStamp(updated)} Uhr`;
    $('status').textContent = '';
  } catch (e) {
    $('status').textContent = 'Die Ziehungszahlen konnten nicht geladen werden. Bitte später erneut versuchen.';
    console.error(e);
  } finally {
    setTimeout(() => { btn.classList.remove('spin'); btn.disabled = false; }, 500);
  }
}

$('refresh').addEventListener('click', load);
window.addEventListener('hashchange', showView);
showView();
load();
