// Shared helpers for reproducing the paper with the UNMODIFIED solver.
const C = require('./load.js');
const NH = 2.4, NL = 1.45, LC = 3000;
const dH = LC / (4 * NH), dL = LC / (4 * NL);
const H = (s = 1) => ({ n: { re: NH, im: 0 }, d: dH * s });
const L = (s = 1, eps = null) => (eps ? { n: { re: NL, im: 0 }, d: dL * s, epsDC: eps } : { n: { re: NL, im: 0 }, d: dL * s });
const mirror = (k) => Array.from({ length: k }, (_, i) => (i % 2 === 0 ? H() : L()));

// UI defaults (index.html sidebar) — the values the paper states it used.
const GP_UI = { epsOx: 3.9, tox_nm: 285, VDirac: 0, T_K: 300, nimp_cm2: 1e11, epsG: 2.45, vF: 1.0e6 };

// paper stack: (HL)^3H | L G_A L G_B | H(LH)^10 ; defScale scales both defect halves
function pairedStack(nF = 7, nB = 21, defScale = 1) {
  return [...mirror(nF), L(defScale, 3.9), { type: 'graphene', pair: 'g', role: 'A' },
          L(defScale, 3.9), { type: 'graphene', pair: 'g', role: 'B' }, ...mirror(nB)];
}
function emptyStack(nF = 7, nB = 21) { return [...mirror(nF), L(), L(), ...mirror(nB)]; }
// legacy single sheet, external plate through tox (the pre-v4 model)
function legacyStack(nF, nB, Vg) { return [...mirror(nF), L(), { type: 'graphene', Vg }, L(), ...mirror(nB)]; }

const gpAt = (Vg, extra = {}) => ({ ...GP_UI, ...extra, pairVoltages: { g: Vg } });
const solve1 = (wl, layers, gp, theta = 0, pol = 's') => {
  const r = C.solveTMM([wl], 1.0, 1.5, layers, theta, pol, gp);
  return { R: r.R[0], T: r.T[0], A: r.A[0], g: r.graphene };
};
// golden/ternary peak search on A (or T)
function peak(layers, gp, guess, win = 10, key = 'A', theta = 0, pol = 's') {
  // coarse scan first so the ternary search starts on the right lobe
  let best = guess, bv = -1;
  for (let k = -40; k <= 40; k++) { const w = guess + win * k / 40; const v = solve1(w, layers, gp, theta, pol)[key]; if (v > bv) { bv = v; best = w; } }
  const wl = C.refinePeak((w) => solve1(w, layers, gp, theta, pol)[key], best, win / 40, 1e-5);
  return { wl, ...solve1(wl, layers, gp, theta, pol) };
}
// half-max points by bisection on either side
function fwhm(layers, gp, pk, key = 'A', span = 60) {
  const half = pk[key] / 2;
  const f = (w) => solve1(w, layers, gp)[key] - half;
  const bis = (a, b) => { let fa = f(a); for (let i = 0; i < 60; i++) { const m = 0.5 * (a + b), fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; if (b - a < 1e-6) break; } return 0.5 * (a + b); };
  // walk outward to bracket
  let lo = pk.wl, hi = pk.wl, step = 0.05;
  while (f(lo) > 0 && pk.wl - lo < span) { lo -= step; step *= 1.3; }
  step = 0.05;
  while (f(hi) > 0 && hi - pk.wl < span) { hi += step; step *= 1.3; }
  const l = bis(lo, pk.wl), h = bis(pk.wl, hi);
  return { lo: l, hi: h, fwhm: h - l };
}
const CLIGHT = 2.99792458e8;
const gammaFromFwhm = (wl0, dwl) => Math.PI * CLIGHT * (dwl * 1e-9) / Math.pow(wl0 * 1e-9, 2); // amplitude rate, s^-1

module.exports = { C, NH, NL, dH, dL, H, L, mirror, GP_UI, pairedStack, emptyStack, legacyStack, gpAt, solve1, peak, fwhm, gammaFromFwhm, CLIGHT };
