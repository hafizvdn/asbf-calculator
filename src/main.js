// DOM wiring: read inputs, run the simulation, render notes, tiles, chart and tables.
import {
  MARGIN, AMOUNTS, YEARS, DEFAULTS, simulate, formatRM as rm, escapeHTML as esc,
  ASB_LIMIT, SAVE_YEARS, SAVE_DEFAULTS, simulateSavings, zakatASB,
} from './calc.js';
import { drawChart, drawSavingsChart } from './chart.js';

const $ = (id) => document.getElementById(id);
const amountSel = $('amount');
const yearsSel = $('years');
const chips = Array.from(document.querySelectorAll('#panel-fin button.chip'));
const svYearsSel = $('sv-years');
const svChips = Array.from(document.querySelectorAll('#panel-save button.chip'));

function fillSelects() {
  for (const a of AMOUNTS) {
    const o = document.createElement('option');
    o.value = String(a);
    o.textContent = rm(a);
    if (a === DEFAULTS.amount) o.selected = true;
    amountSel.appendChild(o);
  }
  for (const y of YEARS) {
    const o = document.createElement('option');
    o.value = String(y);
    o.textContent = y + ' tahun';
    if (y === DEFAULTS.years) o.selected = true;
    yearsSel.appendChild(o);
  }
  for (const y of SAVE_YEARS) {
    const o = document.createElement('option');
    o.value = String(y);
    o.textContent = y + ' tahun';
    if (y === SAVE_DEFAULTS.years) o.selected = true;
    svYearsSel.appendChild(o);
  }
}

/** Parse a number input; empty or invalid falls back to the default, then clamp. */
function num(id, dflt, min = -Infinity, max = Infinity) {
  const v = parseFloat($(id).value);
  if (!Number.isFinite(v)) return dflt;
  return Math.min(max, Math.max(min, v));
}

/** Parse a select value, accepting only values from the allowed list. */
function pick(sel, allowed, dflt) {
  const v = parseInt(sel.value, 10);
  return allowed.includes(v) ? v : dflt;
}

function tile(k, v, s, cls, neg) {
  return '<div class="tile ' + (cls || '') + '"><div class="k">' + esc(k) + '</div>'
    + '<div class="v' + (neg ? ' neg' : '') + '">' + esc(v) + '</div>'
    + (s ? '<div class="s">' + esc(s) + '</div>' : '') + '</div>';
}

const signCls = (n) => (n < 0 ? 'neg' : 'pos');

function render() {
  const P = pick(amountSel, AMOUNTS, DEFAULTS.amount);
  const years = pick(yearsSel, YEARS, DEFAULTS.years);
  const sbr = num('sbr', DEFAULTS.sbr, 0, 12);
  const divPct = num('div', DEFAULTS.div, 0, 12);
  const income = num('income', DEFAULTS.income, 0);
  const rate = sbr + MARGIN;
  $('rateShow').textContent = rate.toFixed(2) + '%';

  const res = simulate(P, years, rate, divPct);
  const annual = res.pmt * 12;
  const first = res.rows[0];

  // notes (all interpolated values are escaped; only our own <b> tags are markup)
  const notes = [];
  let line = 'Kau bayar <b>' + esc(rm(res.pmt)) + ' sebulan</b> (' + esc(rm(annual))
    + ' setahun) dari poket sendiri selama ' + esc(years) + ' tahun. Dividen masuk sebagai unit, bukan tunai.';
  if (res.cross) line += ' Dividen setahun mula melebihi bayaran setahun pada <b>tahun ' + esc(res.cross) + '</b>.';
  else line += ' Dividen setahun tidak pernah melebihi bayaran setahun dalam tempoh ini.';
  notes.push({ c: '', t: line });
  if (divPct < rate) {
    notes.push({ c: 'bad', t: 'Dividen (' + esc(divPct.toFixed(2)) + '%) lebih rendah daripada kadar pinjaman ('
      + esc(rate.toFixed(2)) + '%). Setiap tahun kos pinjaman melebihi pulangan, jadi pelaburan ini rugi.' });
  } else if (divPct - rate < 1) {
    notes.push({ c: 'warn', t: 'Margin antara dividen dan kadar pinjaman cuma ' + esc((divPct - rate).toFixed(2))
      + '%. Kalau dividen turun sedikit, untung hilang.' });
  }
  if (income > 0) {
    const pct = (res.pmt / income) * 100;
    notes.push({
      c: pct > 40 ? 'bad' : pct > 30 ? 'warn' : '',
      t: 'Bayaran bulanan ialah <b>' + esc(pct.toFixed(0)) + '%</b> daripada pendapatan ' + esc(rm(income)) + '.'
        + (pct > 40 ? ' Itu berat kalau pendapatan tak tetap.' : ''),
    });
  }
  $('notes').innerHTML = notes.map((n) => '<div class="note ' + n.c + '">' + n.t + '</div>').join('');

  // tiles
  $('tiles').innerHTML =
    tile('Bayaran bulanan', rm(res.pmt), 'Kadar ' + rate.toFixed(2) + '% setahun')
    + tile('Total bayar bank', rm(res.totalPaid), years + ' tahun')
    + tile('Total interest', rm(res.totalInt), 'Daripada pinjaman ' + rm(P))
    + tile('ASB hujung tempoh', rm(res.asbEnd), 'Dividen terkumpul ' + rm(res.divTotal))
    + tile('Untung tolak interest', rm(res.net), 'ASB hujung tolak total bayar bank', 'hero', res.net < 0)
    + tile('Tahun 1: dividen − interest', rm(first.net), 'Dividen ' + rm(first.div) + ', interest ' + rm(first.int), '', first.net < 0);

  $('chart').innerHTML = drawChart(res, P, years);

  // compare tenures
  const list = Array.from(new Set([21, 25, 30, 35, 40, years])).sort((a, b) => a - b);
  $('cmp').querySelector('tbody').innerHTML = list.map((y) => {
    const r = simulate(P, y, rate, divPct);
    return '<tr class="' + (y === years ? 'sel' : '') + '"><td>' + esc(y) + ' thn</td><td>' + esc(rm(r.pmt))
      + '</td><td>' + esc(rm(r.totalPaid)) + '</td><td>' + esc(rm(r.totalInt)) + '</td><td>' + esc(rm(r.asbEnd))
      + '</td><td class="' + signCls(r.net) + '">' + esc(rm(r.net)) + '</td></tr>';
  }).join('');

  // ledger
  $('ledger').querySelector('tbody').innerHTML = res.rows.map((r) => (
    '<tr class="' + (r.y === res.cross ? 'cross' : '') + '"><td>' + esc(r.y) + '</td><td>' + esc(rm(r.div))
    + '</td><td>' + esc(rm(r.int)) + '</td><td class="' + signCls(r.net) + '">' + esc(rm(r.net))
    + '</td><td>' + esc(rm(r.paid)) + '</td><td>' + esc(rm(r.asb)) + '</td><td>' + esc(rm(r.bal)) + '</td></tr>'
  )).join('');
  $('ledgerCap').textContent = 'Jumlah dividen − interest: ' + rm(res.net) + '. Bayar bank setahun dari poket: ' + rm(annual) + '.';

  // scenario chip pressed state
  for (const b of chips) {
    const on = Math.abs(parseFloat(b.dataset.sbr) - sbr) < 0.001 && Math.abs(parseFloat(b.dataset.div) - divPct) < 0.001;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

// ---------------------------------------------------------------------------
// ASB biasa tab

function renderSavings() {
  const monthly = num('sv-monthly', SAVE_DEFAULTS.monthly, 0, 100000);
  const years = pick(svYearsSel, SAVE_YEARS, SAVE_DEFAULTS.years);
  const divPct = num('sv-div', SAVE_DEFAULTS.div, 0, 12);
  const res = simulateSavings(monthly, years, divPct);
  const last = res.rows[res.rows.length - 1];
  const gainPct = res.totalDeposit > 0 ? (res.divTotal / res.totalDeposit) * 100 : 0;

  const notes = [];
  notes.push({ c: '', t: 'Simpan <b>' + esc(rm(monthly)) + ' sebulan</b> (' + esc(rm(monthly * 12)) + ' setahun) selama '
    + esc(years) + ' tahun. Duit kau masuk ' + esc(rm(res.totalDeposit)) + ', jadi <b>' + esc(rm(res.asbEnd))
    + '</b> dengan dividen ' + esc(divPct.toFixed(2)) + '% setahun.' });
  notes.push({ c: '', t: 'Dividen tahun ke-' + esc(years) + ' lebih kurang <b>' + esc(rm(last.div)) + '</b>, purata '
    + esc(rm(last.div / 12)) + ' sebulan. Dividen masuk sebagai unit, bukan tunai.' });
  if (res.limitYear !== null) {
    notes.push({ c: 'warn', t: 'Jumlah simpanan melebihi had pelaburan ASB ' + esc(rm(ASB_LIMIT)) + ' seorang pada tahun '
      + esc(res.limitYear) + '. Simpanan selepas had tak boleh masuk ASB, jadi angka sebenar lebih rendah.' });
  }
  $('sv-notes').innerHTML = notes.map((n) => '<div class="note ' + n.c + '">' + n.t + '</div>').join('');

  $('sv-tiles').innerHTML =
    tile('Simpanan bulanan', rm(monthly), rm(monthly * 12) + ' setahun')
    + tile('Jumlah simpanan', rm(res.totalDeposit), years + ' tahun')
    + tile('Dividen terkumpul', rm(res.divTotal), 'Pulangan ' + gainPct.toFixed(0) + '% atas simpanan')
    + tile('Nilai ASB hujung tempoh', rm(res.asbEnd), 'Simpanan + dividen dikompaun', 'hero')
    + tile('Dividen tahun akhir', rm(last.div), 'Purata ' + rm(last.div / 12) + ' sebulan')
    + tile('Dividen tahun 1', rm(res.rows[0].div), 'Kecil sebab simpanan baru bermula');

  $('sv-chart').innerHTML = drawSavingsChart(res, years);

  $('sv-ledger').querySelector('tbody').innerHTML = res.rows.map((r) => (
    '<tr><td>' + esc(r.y) + '</td><td>' + esc(rm(r.dep)) + '</td><td>' + esc(rm(r.div)) + '</td><td>'
    + esc(rm(r.deposited)) + '</td><td>' + esc(rm(r.asb)) + '</td></tr>'
  )).join('');
  $('sv-ledgerCap').textContent = 'Jumlah dividen: ' + rm(res.divTotal) + '. Simpanan setahun: ' + rm(monthly * 12) + '.';

  for (const b of svChips) {
    const on = Math.abs(parseFloat(b.dataset.div) - divPct) < 0.001;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

// ---------------------------------------------------------------------------
// Zakat tab

const zkTypeChips = Array.from(document.querySelectorAll('[data-zk-type]'));
const zkNisabChips = Array.from(document.querySelectorAll('[data-nisab]'));

function renderZakat() {
  const financed = zkTypeChips.some((b) => b.dataset.zkType === 'financed' && b.getAttribute('aria-pressed') === 'true');
  $('zk-lowest-field').hidden = financed;
  const nisab = num('zk-nisab', 38748, 0);
  const z = zakatASB({
    financed,
    lowest: num('zk-lowest', 0, 0),
    dividend: num('zk-div', 0, 0),
    other: num('zk-other', 0, 0),
    nisab,
  });

  const notes = [];
  if (z.due) {
    notes.push({ c: '', t: '<b>Wajib zakat.</b> Harta dikira ' + esc(rm(z.base)) + ' cukup nisab ' + esc(rm(nisab))
      + '. Zakat <b>' + esc(rm(z.zakat)) + '</b> setahun.' });
  } else {
    notes.push({ c: 'warn', t: '<b>Belum wajib zakat.</b> Harta dikira ' + esc(rm(z.base)) + ' bawah nisab ' + esc(rm(nisab))
      + ', kurang ' + esc(rm(z.shortfall)) + '.' });
  }
  if (financed) {
    notes.push({ c: '', t: 'ASB Financing: modal masih terikat dengan bank, jadi hanya dividen, bonus dan simpanan lain dikira. Semak kaedah negeri kau.' });
  }
  $('zk-notes').innerHTML = notes.map((n) => '<div class="note ' + n.c + '">' + n.t + '</div>').join('');

  $('zk-tiles').innerHTML =
    tile('Zakat setahun', rm(z.zakat), z.due ? '2.5% × ' + rm(z.base) : 'Belum cukup nisab', 'hero')
    + tile('Kalau bayar bulanan', rm(z.zakat / 12), 'Zakat setahun ÷ 12')
    + tile('Harta dikira', rm(z.base), financed ? 'Dividen + bonus + simpanan lain' : 'Baki terendah + dividen + lain')
    + tile('Nisab', rm(nisab), 'Nilai 85g emas');

  for (const b of zkNisabChips) b.setAttribute('aria-pressed', Math.abs(parseFloat(b.dataset.nisab) - nisab) < 0.5 ? 'true' : 'false');
}

for (const b of zkTypeChips) {
  b.addEventListener('click', () => {
    for (const o of zkTypeChips) o.setAttribute('aria-pressed', o === b ? 'true' : 'false');
    renderZakat();
  });
}
for (const b of zkNisabChips) {
  b.addEventListener('click', () => { $('zk-nisab').value = b.dataset.nisab; renderZakat(); });
}
for (const id of ['zk-lowest', 'zk-div', 'zk-other', 'zk-nisab']) {
  $(id).addEventListener('input', renderZakat);
  $(id).addEventListener('change', renderZakat);
}

// ---------------------------------------------------------------------------
// Tabs

const tabs = [
  { tab: $('tab-fin'), panel: $('panel-fin'), hash: '#financing' },
  { tab: $('tab-save'), panel: $('panel-save'), hash: '#biasa' },
  { tab: $('tab-zakat'), panel: $('panel-zakat'), hash: '#zakat' },
];

function selectTab(index, focus) {
  tabs.forEach((t, i) => {
    const on = i === index;
    t.tab.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tab.tabIndex = on ? 0 : -1;
    t.panel.hidden = !on;
  });
  if (focus) tabs[index].tab.focus();
  if (location.hash !== tabs[index].hash) history.replaceState(null, '', tabs[index].hash);
}

tabs.forEach((t, i) => {
  t.tab.addEventListener('click', () => selectTab(i, false));
  t.tab.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next !== null) { e.preventDefault(); selectTab(next, true); }
  });
});

// ---------------------------------------------------------------------------
// Theme picker: auto follows the system; the choice is remembered on this device only.

const THEMES = ['auto', 'light', 'dark', 'pink', 'pink-dark'];
const themeButtons = Array.from(document.querySelectorAll('[data-theme-choice]'));

function applyTheme(choice) {
  const root = document.documentElement;
  if (choice === 'auto') delete root.dataset.theme;
  else root.dataset.theme = choice;
  for (const b of themeButtons) {
    b.setAttribute('aria-pressed', b.dataset.themeChoice === choice ? 'true' : 'false');
  }
  const icon = document.getElementById('favicon');
  if (icon) icon.href = choice.startsWith('pink') ? 'icons/favicon-pink.svg' : 'icons/favicon.svg';
}

for (const b of themeButtons) {
  b.addEventListener('click', () => {
    const choice = THEMES.includes(b.dataset.themeChoice) ? b.dataset.themeChoice : 'auto';
    applyTheme(choice);
    try {
      if (choice === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', choice);
    } catch (e) { /* storage blocked: theme still applies for this visit */ }
  });
}
applyTheme(THEMES.includes(document.documentElement.dataset.theme) ? document.documentElement.dataset.theme : 'auto');

fillSelects();
for (const id of ['amount', 'years', 'sbr', 'div', 'income']) {
  $(id).addEventListener('input', render);
  $(id).addEventListener('change', render);
}
for (const b of chips) {
  b.addEventListener('click', () => {
    $('sbr').value = b.dataset.sbr;
    $('div').value = b.dataset.div;
    render();
  });
}
for (const id of ['sv-monthly', 'sv-years', 'sv-div']) {
  $(id).addEventListener('input', renderSavings);
  $(id).addEventListener('change', renderSavings);
}
for (const b of svChips) {
  b.addEventListener('click', () => {
    $('sv-div').value = b.dataset.div;
    renderSavings();
  });
}
render();
renderSavings();
renderZakat();
const startTab = tabs.findIndex((t) => t.hash === location.hash);
if (startTab > 0) selectTab(startTab, false);
