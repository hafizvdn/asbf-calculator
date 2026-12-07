import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, monthlyPayment, formatRM, AMOUNTS, YEARS, simulateSavings, SAVE_YEARS, zakatASB } from '../src/calc.js';
import { drawChart, drawSavingsChart } from '../src/chart.js';

const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: got ${actual}, expected ${expected} ±${tol}`);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

test('monthly payment matches bank schedule at 4.25% (±RM1)', () => {
  const vectors = [
    [30000, 21, 180],
    [30000, 40, 130],
    [100000, 25, 542],
    [150000, 35, 687],
    [199000, 24, 1103],
    [200000, 21, 1201],
    [200000, 30, 984],
    [200000, 40, 867],
  ];
  for (const [P, y, expected] of vectors) {
    near(monthlyPayment(P, y, 4.25), expected, 1, `P=${P} y=${y}`);
    assert.equal(simulate(P, y, 4.25, 5.75).pmt, monthlyPayment(P, y, 4.25));
  }
});

test('final balance is 0 for every amount × tenure at 4.25%, 5.25%, 6.25%', () => {
  for (const rate of [4.25, 5.25, 6.25]) {
    for (const P of AMOUNTS) {
      for (const y of YEARS) {
        const res = simulate(P, y, rate, 5.75);
        assert.equal(res.rows.length, y);
        assert.equal(res.rows[y - 1].bal, 0, `P=${P} y=${y} rate=${rate}`);
      }
    }
  }
});

test('totalPaid − totalInt equals principal (±RM1)', () => {
  for (const rate of [4.25, 5.25, 6.25]) {
    for (const P of AMOUNTS) {
      for (const y of YEARS) {
        const res = simulate(P, y, rate, 5.75);
        near(res.totalPaid - res.totalInt, P, 1, `P=${P} y=${y} rate=${rate}`);
      }
    }
  }
});

test('row sums match totals', () => {
  for (const [P, y, rate] of [[200000, 21, 4.25], [30000, 40, 6.25], [199000, 24, 5.25]]) {
    const res = simulate(P, y, rate, 5.75);
    near(sum(res.rows.map((r) => r.int)), res.totalInt, 1e-6, 'interest sum');
    near(sum(res.rows.map((r) => r.paid)), res.totalPaid, 1e-6, 'paid sum');
  }
});

test('RM200,000, 21 years, 4.25%, dividend 5.75%', () => {
  const res = simulate(200000, 21, 4.25, 5.75);
  near(res.asbEnd, 647020, 1, 'asbEnd');
  near(res.totalInt, 102700, 100, 'totalInt');
  near(res.net, 344300, 100, 'net');
  assert.equal(res.cross, 6);
  near(res.divTotal, res.asbEnd - 200000, 1e-9, 'divTotal');
});

test('RM200,000, 30 years, 4.25%, dividend 5.75%', () => {
  const res = simulate(200000, 30, 4.25, 5.75);
  near(res.asbEnd, 1070142, 1, 'asbEnd');
  assert.equal(res.cross, 2);
});

test('0% rate: payment is P/n, no interest, no NaN', () => {
  const P = 120000, y = 25;
  const res = simulate(P, y, 0, 5.75);
  assert.equal(res.pmt, Math.round(P / (y * 12)));
  assert.equal(res.totalInt, 0);
  near(res.totalPaid, P, 1e-6, 'totalPaid');
  assert.equal(res.rows[y - 1].bal, 0);
  for (const r of res.rows) {
    for (const v of Object.values(r)) assert.ok(Number.isFinite(v), `non-finite in row ${r.y}`);
  }
  for (const k of ['pmt', 'totalPaid', 'totalInt', 'asbEnd', 'net', 'divTotal']) {
    assert.ok(Number.isFinite(res[k]), k);
  }
});

test('0% dividend: ASB stays at P and never crosses', () => {
  const res = simulate(200000, 21, 4.25, 0);
  assert.equal(res.asbEnd, 200000);
  assert.equal(res.divTotal, 0);
  assert.equal(res.cross, null);
});

test('formatRM', () => {
  assert.equal(formatRM(1201), 'RM1,201');
  assert.equal(formatRM(-1234.6), '−RM1,235');
  assert.equal(formatRM(0), 'RM0');
  assert.equal(formatRM(1070142.4), 'RM1,070,142');
});

test('drawChart returns clean SVG markup with two polylines', () => {
  for (const [P, y, rate, d] of [[200000, 21, 4.25, 5.75], [30000, 40, 0, 0], [199000, 27, 6.25, 4.25]]) {
    const svg = drawChart(simulate(P, y, rate, d), P, y);
    assert.equal(typeof svg, 'string');
    assert.ok(svg.startsWith('<'));
    assert.equal((svg.match(/<polyline/g) || []).length, 2);
    assert.ok(!svg.includes('NaN'), 'contains NaN');
    assert.ok(!svg.includes('undefined'), 'contains undefined');
  }
});

test('recalculation for 40 years is fast (< 50 ms)', () => {
  const t0 = performance.now();
  for (const y of [21, 25, 30, 35, 40, 40]) simulate(200000, y, 4.25, 5.75);
  drawChart(simulate(200000, 40, 4.25, 5.75), 200000, 40);
  assert.ok(performance.now() - t0 < 50);
});

// ---------------------------------------------------------------------------
// ASB biasa

test('savings: dividend on minimum monthly balance, compounded yearly', () => {
  const res = simulateSavings(100, 2, 6);
  // Year 1: deposits 0..1100 held over 12 months -> 66 * 100 * 0.5% = 33
  near(res.rows[0].div, 33, 1e-9, 'year 1 dividend');
  near(res.rows[0].asb, 1233, 1e-9, 'year 1 value');
  // Year 2: (12 * 1233 + 6600) * 0.5% = 106.98
  near(res.rows[1].div, 106.98, 1e-9, 'year 2 dividend');
  near(res.asbEnd, 2539.98, 1e-9, 'year 2 value');
  assert.equal(res.totalDeposit, 2400);
  near(res.divTotal, 139.98, 1e-9, 'divTotal');
});

test('savings: 0% dividend keeps value equal to deposits', () => {
  const res = simulateSavings(500, 20, 0);
  assert.equal(res.asbEnd, 120000);
  assert.equal(res.divTotal, 0);
  assert.equal(res.limitYear, null);
});

test('savings: row sums and limit warning year', () => {
  const res = simulateSavings(1000, 20, 5.75);
  near(res.rows.reduce((a, r) => a + r.dep + r.div, 0), res.asbEnd, 1e-6, 'deposits + dividends = value');
  assert.equal(res.rows.length, 20);
  // 12,000 a year passes RM200,000 in year 17
  assert.equal(res.limitYear, 17);
});

test('savings: 0 deposit and every tenure are finite; chart is clean', () => {
  for (const y of SAVE_YEARS) {
    for (const [m, d] of [[0, 5.75], [500, 0], [2500, 12]]) {
      const res = simulateSavings(m, y, d);
      assert.ok(Number.isFinite(res.asbEnd));
      const svg = drawSavingsChart(res, y);
      assert.ok(svg.startsWith('<'));
      assert.equal((svg.match(/<polyline/g) || []).length, 2);
      assert.ok(!svg.includes('NaN') && !svg.includes('undefined'), `bad svg y=${y} m=${m} d=${d}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Zakat

test('zakat: own ASB above nisab pays 2.5% on balance + dividend + other', () => {
  const z = zakatASB({ financed: false, lowest: 50000, dividend: 2875, other: 0, nisab: 38748 });
  assert.equal(z.base, 52875);
  assert.equal(z.due, true);
  near(z.zakat, 1321.875, 1e-9, 'zakat');
});

test('zakat: ASB Financing ignores pledged capital', () => {
  const z = zakatASB({ financed: true, lowest: 200000, dividend: 11500, other: 0, nisab: 38748 });
  assert.equal(z.base, 11500);
  assert.equal(z.due, false);
  assert.equal(z.zakat, 0);
  assert.equal(z.shortfall, 38748 - 11500);
  // other savings can push it over nisab
  const z2 = zakatASB({ financed: true, lowest: 200000, dividend: 11500, other: 30000, nisab: 38748 });
  assert.equal(z2.due, true);
  near(z2.zakat, 41500 * 0.025, 1e-9, 'zakat with other savings');
});

test('zakat: exactly at nisab is due; zero wealth is not', () => {
  assert.equal(zakatASB({ financed: false, lowest: 33996, dividend: 0, other: 0, nisab: 33996 }).due, true);
  assert.equal(zakatASB({ financed: false, lowest: 0, dividend: 0, other: 0, nisab: 0 }).due, false);
});
