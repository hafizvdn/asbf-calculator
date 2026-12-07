// Builds chart markup as SVG strings. No DOM access.
import { formatRM, escapeHTML } from './calc.js';

export const CHART_W = 640;
export const CHART_H = 260;

const L = 56, R = 14, T = 14, B = 30;

/** Smallest "nice" tick step so that 4 steps cover maxV. */
function niceTop(maxV) {
  const raw = maxV / 4;
  const m = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].map((k) => k * m).find((s) => s >= raw);
  return step * 4;
}

/** Shared scales, grid and axis labels for a 0..years by 0..maxV chart. */
function frame(maxValue, years) {
  const W = CHART_W, H = CHART_H;
  const top = niceTop(Math.max(maxValue, 1000));
  const span = Math.max(years, 1);
  const X = (x) => L + (x / span) * (W - L - R);
  const Y = (v) => T + (1 - v / top) * (H - T - B);
  const fmt = (v) => {
    if (v >= 1e6) return (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1) + 'j';
    if (v > 0 && v < 1000) return String(Math.round(v));
    return String(Math.round(v / 100) / 10) + 'k';
  };
  const pts = (a) => a.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ');

  let svg = '';
  for (let g = 0; g <= 4; g++) {
    const v = (top * g) / 4;
    const yy = Y(v);
    svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end">${fmt(v)}</text>`;
  }
  const xs = years <= 25 ? 5 : 10;
  for (let t = 0; t <= years; t += xs) {
    if (t !== years && years - t < xs / 2) continue; // too close to the final year label
    svg += `<text x="${X(t)}" y="${H - 10}" text-anchor="middle">${t}</text>`;
  }
  if (years % xs !== 0) {
    svg += `<text x="${X(years)}" y="${H - 10}" text-anchor="middle">${years}</text>`;
  }
  return { svg, X, Y, pts };
}

/** End-of-line dot and value label for the ASB line. */
function endLabel(X, Y, last) {
  return `<circle class="dot-asb" cx="${X(last[0])}" cy="${Y(last[1])}" r="4"/>`
    + `<text class="end-asb" x="${X(last[0]) - 8}" y="${Y(last[1]) - 8}" text-anchor="end">${escapeHTML(formatRM(last[1]))}</text>`;
}

// axis title sits under the y labels, so it never hits the last year tick
const xTitle = `<text x="${L - 8}" y="${CHART_H - 10}" text-anchor="end">tahun</text>`;

/**
 * Financing chart: ASB value vs loan balance.
 * @param {ReturnType<import('./calc.js').simulate>} res simulation result
 * @param {number} P principal (starting ASB value and loan balance)
 * @param {number} years tenure in years
 * @returns {string} inner SVG markup for a 640x260 viewBox
 */
export function drawChart(res, P, years) {
  const { svg: base, X, Y, pts } = frame(Math.max(res.asbEnd, P), years);
  const asbPts = [[0, P]];
  const loanPts = [[0, P]];
  res.rows.forEach((r) => { asbPts.push([r.y, r.asb]); loanPts.push([r.y, r.bal]); });

  let svg = base;
  svg += `<polygon class="a-asb" points="${X(0)},${Y(0)} ${pts(asbPts)} ${X(years)},${Y(0)}"/>`;
  svg += `<polyline class="l-loan" points="${pts(loanPts)}"/>`;
  svg += `<polyline class="l-asb" points="${pts(asbPts)}"/>`;
  svg += endLabel(X, Y, asbPts[asbPts.length - 1]);
  svg += `<circle class="dot-loan" cx="${X(0)}" cy="${Y(P)}" r="4"/>`;
  svg += xTitle;
  return svg;
}

/**
 * Savings chart: ASB value vs total deposited.
 * @param {ReturnType<import('./calc.js').simulateSavings>} res savings result
 * @param {number} years number of years
 * @returns {string} inner SVG markup for a 640x260 viewBox
 */
export function drawSavingsChart(res, years) {
  const { svg: base, X, Y, pts } = frame(res.asbEnd, years);
  const asbPts = [[0, 0]];
  const depPts = [[0, 0]];
  res.rows.forEach((r) => { asbPts.push([r.y, r.asb]); depPts.push([r.y, r.deposited]); });

  let svg = base;
  svg += `<polygon class="a-asb" points="${X(0)},${Y(0)} ${pts(asbPts)} ${X(years)},${Y(0)}"/>`;
  svg += `<polyline class="l-dep" points="${pts(depPts)}"/>`;
  svg += `<polyline class="l-asb" points="${pts(asbPts)}"/>`;
  svg += endLabel(X, Y, asbPts[asbPts.length - 1]);
  svg += xTitle;
  return svg;
}
