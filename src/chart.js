// Builds the ASB vs loan balance chart as an SVG string. No DOM access.
import { formatRM, escapeHTML } from './calc.js';

export const CHART_W = 640;
export const CHART_H = 260;

/**
 * @param {ReturnType<import('./calc.js').simulate>} res simulation result
 * @param {number} P principal (starting ASB value and loan balance)
 * @param {number} years tenure in years
 * @returns {string} inner SVG markup for a 640x260 viewBox
 */
export function drawChart(res, P, years) {
  const W = CHART_W, H = CHART_H, L = 56, R = 14, T = 14, B = 30;
  const maxV = Math.max(res.asbEnd, P, 1);
  const mag = Math.pow(10, Math.floor(Math.log10(maxV)));
  const stepNice = mag / 2;
  const top = Math.ceil(maxV / stepNice) * stepNice;
  const span = Math.max(years, 1);
  const X = (x) => L + (x / span) * (W - L - R);
  const Y = (v) => T + (1 - v / top) * (H - T - B);
  const fmt = (v) => (v >= 1e6
    ? (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1) + 'j'
    : Math.round(v / 1000) + 'k');

  let svg = '';
  for (let g = 0; g <= 4; g++) {
    const v = (top * g) / 4;
    const yy = Y(v);
    svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end">${fmt(v)}</text>`;
  }

  const xs = years <= 25 ? 5 : 10;
  for (let t = 0; t <= years; t += xs) {
    svg += `<text x="${X(t)}" y="${H - 10}" text-anchor="middle">${t}</text>`;
  }
  if (years % xs !== 0) {
    svg += `<text x="${X(years)}" y="${H - 10}" text-anchor="middle">${years}</text>`;
  }

  const asbPts = [[0, P]];
  const loanPts = [[0, P]];
  res.rows.forEach((r) => { asbPts.push([r.y, r.asb]); loanPts.push([r.y, r.bal]); });
  const pts = (a) => a.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ');

  svg += `<polygon class="a-asb" points="${X(0)},${Y(0)} ${pts(asbPts)} ${X(years)},${Y(0)}"/>`;
  svg += `<polyline class="l-loan" points="${pts(loanPts)}"/>`;
  svg += `<polyline class="l-asb" points="${pts(asbPts)}"/>`;
  const last = asbPts[asbPts.length - 1];
  svg += `<circle class="dot-asb" cx="${X(last[0])}" cy="${Y(last[1])}" r="4"/>`;
  svg += `<text class="end-asb" x="${X(last[0]) - 8}" y="${Y(last[1]) - 8}" text-anchor="end">${escapeHTML(formatRM(last[1]))}</text>`;
  svg += `<circle class="dot-loan" cx="${X(0)}" cy="${Y(P)}" r="4"/>`;
  svg += `<text x="${W - R}" y="${H - 10}" text-anchor="end">tahun</text>`;
  return svg;
}
