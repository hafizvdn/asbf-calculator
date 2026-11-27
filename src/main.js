// DOM wiring: read inputs, run the simulation, render notes, tiles, chart and tables.
import {
  MARGIN, AMOUNTS, YEARS, DEFAULTS, simulate, formatRM as rm, escapeHTML as esc,
} from './calc.js';
import { drawChart } from './chart.js';

const $ = (id) => document.getElementById(id);
const amountSel = $('amount');
const yearsSel = $('years');
const chips = Array.from(document.querySelectorAll('button.chip'));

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
render();
