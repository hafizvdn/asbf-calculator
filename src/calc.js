// Pure calculation helpers. No DOM or window access so they run under Node tests.

/** Fixed bank margin added on top of SBR, in percent per year. */
export const MARGIN = 1.5;

/** Financing amounts offered, matching the rows of the bank schedule. */
export const AMOUNTS = (() => {
  const list = [];
  for (let a = 30000; a <= 195000; a += 5000) list.push(a);
  list.push(199000, 200000);
  return list;
})();

/** Tenures offered, in years. */
export const YEARS = Array.from({ length: 20 }, (_, i) => 21 + i);

export const DEFAULTS = Object.freeze({
  amount: 200000,
  years: 21,
  sbr: 2.75,
  div: 5.75,
  income: 0,
});

/** Scenario chips: label, SBR and dividend. */
export const PRESETS = Object.freeze([
  { label: 'Sekarang', sbr: 2.75, div: 5.75 },
  { label: 'SBR +1%', sbr: 3.75, div: 5.75 },
  { label: 'SBR +2%', sbr: 4.75, div: 5.75 },
  { label: 'Dividen 5%', sbr: 2.75, div: 5.0 },
  { label: 'Dividen 4.25%', sbr: 2.75, div: 4.25 },
  { label: 'SBR +1%, dividen 5%', sbr: 3.75, div: 5.0 },
]);

/**
 * Format a number as Malaysian ringgit, rounded to whole RM, with en-US
 * thousands separators. Negative values use a true minus sign (U+2212).
 */
export function formatRM(n) {
  if (!Number.isFinite(n)) return 'RM0';
  const abs = Math.round(Math.abs(n));
  const s = abs.toLocaleString('en-US');
  return (n < 0 && abs !== 0 ? '−' : '') + 'RM' + s;
}

/** Escape text for safe insertion into HTML. */
export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

/**
 * Monthly instalment, rounded to the nearest RM like the bank schedule.
 * @param {number} P principal in RM
 * @param {number} years tenure in years
 * @param {number} ratePct financing rate, percent per year
 */
export function monthlyPayment(P, years, ratePct) {
  const r = ratePct / 100 / 12;
  const n = years * 12;
  const exact = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
  return Math.round(exact);
}

/**
 * Simulate the financing and the ASB holding year by year.
 * Dividend compounds yearly on the ASB value at the start of the year.
 * @returns {{pmt:number, rows:Array<{y:number,div:number,int:number,paid:number,net:number,asb:number,bal:number}>,
 *   totalPaid:number, totalInt:number, asbEnd:number, net:number, cross:number|null, divTotal:number}}
 */
export function simulate(P, years, ratePct, divPct) {
  const r = ratePct / 100 / 12;
  const pmt = monthlyPayment(P, years, ratePct);
  let bal = P;
  let asb = P;
  let totalPaid = 0;
  let totalInt = 0;
  let cross = null;
  const rows = [];

  for (let y = 1; y <= years; y++) {
    const div = (asb * divPct) / 100;
    let intY = 0;
    let paidY = 0;
    for (let m = 1; m <= 12; m++) {
      const i = bal * r;
      let pay = Math.min(pmt, bal + i);
      if (y === years && m === 12) pay = bal + i; // last month settles the balance
      bal = bal + i - pay;
      intY += i;
      paidY += pay;
    }
    if (bal < 0.5) bal = 0;
    asb += div;
    totalPaid += paidY;
    totalInt += intY;
    if (cross === null && div >= paidY) cross = y;
    rows.push({ y, div, int: intY, paid: paidY, net: div - intY, asb, bal });
  }

  return {
    pmt,
    rows,
    totalPaid,
    totalInt,
    asbEnd: asb,
    net: asb - totalPaid,
    cross,
    divTotal: asb - P,
  };
}

// ---------------------------------------------------------------------------
// ASB biasa (plain monthly savings, no financing)

/** Personal ASB investment limit in RM. Used for a warning only. */
export const ASB_LIMIT = 200000;

/** Tenures offered for plain savings, in years. */
export const SAVE_YEARS = Array.from({ length: 40 }, (_, i) => i + 1);

export const SAVE_DEFAULTS = Object.freeze({
  monthly: 500,
  years: 20,
  div: 5.75,
});

/** Dividend chips for the savings tab. */
export const SAVE_PRESETS = Object.freeze([5.75, 5.0, 4.25]);

/**
 * Simulate fixed monthly deposits into ASB.
 * Dividend is computed on the minimum monthly balance: a deposit made in month m
 * earns from month m+1. Dividend is credited as units at year end and compounds.
 * @param {number} monthly deposit per month in RM
 * @param {number} years number of years
 * @param {number} divPct dividend, percent per year
 * @returns {{rows:Array<{y:number,dep:number,div:number,deposited:number,asb:number}>,
 *   totalDeposit:number, asbEnd:number, divTotal:number, limitYear:number|null}}
 */
export function simulateSavings(monthly, years, divPct) {
  const rm = divPct / 100 / 12;
  let asb = 0;
  let deposited = 0;
  let limitYear = null;
  const rows = [];
  for (let y = 1; y <= years; y++) {
    let div = 0;
    let bal = asb;
    for (let m = 1; m <= 12; m++) {
      div += bal * rm; // balance held through the whole month
      bal += monthly; // this month's deposit counts from next month
    }
    const dep = monthly * 12;
    deposited += dep;
    asb = bal + div;
    if (limitYear === null && deposited > ASB_LIMIT) limitYear = y;
    rows.push({ y, dep, div, deposited, asb });
  }
  return { rows, totalDeposit: deposited, asbEnd: asb, divTotal: asb - deposited, limitYear };
}

// ---------------------------------------------------------------------------
// Zakat ASB

export const ZAKAT_RATE = 0.025;

/**
 * Zakat on ASB savings for one haul (year).
 * Own savings: (lowest balance + dividend/bonus + other savings) × 2.5%.
 * ASB Financing: the financed capital is still pledged to the bank, so only
 * dividend/bonus (plus other savings) counts.
 * @returns {{base:number, due:boolean, zakat:number, shortfall:number}}
 */
export function zakatASB({ financed, lowest, dividend, other, nisab }) {
  const base = (financed ? 0 : lowest) + dividend + other;
  const due = base > 0 && base >= nisab;
  return { base, due, zakat: due ? base * ZAKAT_RATE : 0, shortfall: due ? 0 : nisab - base };
}
