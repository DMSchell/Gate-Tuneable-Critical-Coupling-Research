
const S = require('./common.js');
const C = S.C, out = {};
const stage = process.argv[2], arg = process.argv[3];
const T_eV = C.KB_EV * 300;
const P = S.pairedStack();
const log = (m) => require('fs').appendFileSync(__dirname + `/log_${stage}${arg ? '_' + arg : ''}.txt`, new Date().toISOString() + ' ' + m + '\n');
const fixedA = (layers, wl, Vg, extra = {}, th = 0, pol = 's') => S.solve1(wl, layers, S.gpAt(Vg, extra), th, pol);
function vcc(layers, extra, a, b, guess, iters = 22) {
  let g = guess;
  const f = (V) => { const q = S.peak(layers, S.gpAt(V, extra), g, 2, 'A'); g = q.wl; return q; };
  for (let i = 0; i < iters; i++) { const m1 = a + (b - a) * 0.382, m2 = a + (b - a) * 0.618; if (f(m1).A < f(m2).A) a = m1; else b = m2; }
  const V = (a + b) / 2; const q = f(V); return { V, A: q.A, wl: q.wl, R: q.R, T: q.T, bracket: b - a };
}
function model(layers, extra, a, b, guessOn = 3001.7) {
  const on = vcc(layers, extra, a, b, guessOn); log('vcc ' + on.V);
  const off_tr = S.peak(layers, S.gpAt(180, extra), on.wl - 4, 10, 'A');
  const off_fx = fixedA(layers, on.wl, 180, extra);
  const z_tr = S.peak(layers, S.gpAt(0, extra), on.wl - 1.5, 6, 'A');
  const z_fx = fixedA(layers, on.wl, 0, extra);
  return { Vcc: on.V, bracket: on.bracket, A_on: on.A, wl_on: on.wl, R_on: on.R, T_on: on.T,
    A180_tracked: off_tr.A, wl180: off_tr.wl, A180_fixed: off_fx.A, R180_fixed: off_fx.R, T180_fixed: off_fx.T,
    A0_tracked: z_tr.A, A0_fixed: z_fx.A, contrast_fixed: on.A / off_fx.A, contrast_tracked: on.A / off_tr.A };
}
const pk623 = S.peak(P, S.gpAt(62.3), 3001.7, 2, 'A');
const lamOn = pk623.wl; out.lamOn = lamOn; out.A623 = pk623.A;
log('start lamOn ' + lamOn);
if (stage === 'base') {
  out.base = model(P, {}, 55, 70);
  out.fwhm_623 = S.fwhm(P, S.gpAt(62.3), pk623, 'A').fwhm;
  out.t11 = {};
  for (const V of [0, 62.3, 180]) { const pk = V === 62.3 ? pk623 : S.peak(P, S.gpAt(V), V === 180 ? 2997.4 : 3000.2, 4, 'A');
    const a = C.computeFieldAbsorption([pk.wl], 1, 1.5, P, 0, 's', S.gpAt(V), 0)[0], b = C.computeFieldAbsorption([pk.wl], 1, 1.5, P, 0, 's', S.gpAt(V), 1)[0];
    const g = pk.g[0]; out.t11['V' + V] = { wl: pk.wl, A: pk.A, R: pk.R, T: pk.T, ratio: b / a, sumdiff: Math.abs(a + b - pk.A), n_cm2: g.n_cm2, EF: g.mu_eV, EF_B: pk.g[1].mu_eV, Gamma_meV: g.Gamma_meV, Cg: g.Cg_Fm2, Eox: g.E_oxide_MVcm, Vq: g.V_quantum, Vox: g.V_oxide }; }
}
if (stage === 'sweep') {
  out.sweep = []; let g = 3000.2;
  const Vs = []; for (let V = 0; V <= 180.0001; V += 1) Vs.push(V);
  for (const V of Vs) { const f = fixedA(P, lamOn, V); const t = S.peak(P, S.gpAt(V), g, out.sweep.length ? 4 : 10, 'A'); g = t.wl;
    out.sweep.push({ V, A_fixed: f.A, R_fixed: f.R, T_fixed: f.T, A_tr: t.A, R_tr: t.R, T_tr: t.T, wl_tr: t.wl, EF: t.g[0].mu_eV }); if (V % 20 === 0) log('V ' + V); }
}
if (stage === 'angle') {
  out.angle = [];
  for (let th = 0; th <= 12.0001; th += 0.5) { const s = fixedA(P, lamOn, 62.3, {}, th, 's'), p = fixedA(P, lamOn, 62.3, {}, th, 'p'); out.angle.push({ th, A_s: s.A, A_p: p.A }); }
  out.angle_tracked = [];
  for (const th of [0, 5, 10, 20]) { const guess = lamOn * Math.cos((th * Math.PI / 180) / 1.6);
    const ps = S.peak(P, S.gpAt(62.3), guess, 25, 'A', th, 's'), pp = S.peak(P, S.gpAt(62.3), ps.wl, 3, 'A', th, 'p');
    out.angle_tracked.push({ th, wl_s: ps.wl, A_s: ps.A, wl_p: pp.wl, A_p: pp.A }); }
  // tilt needed to pull a +1% thick cavity back to lamOn at 62.3 V (s-pol)
  const st = S.pairedStack(7, 21, 1.01); let lo = 0, hi = 20;
  const res = (th) => S.peak(st, S.gpAt(62.3), (lamOn + 12) * Math.cos((th * Math.PI / 180) / 1.6), 30, 'A', th, 's').wl;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (res(m) > lamOn) lo = m; else hi = m; }
  out.tilt_for_1pct = (lo + hi) / 2; out.tilt_A = S.peak(st, S.gpAt(62.3), lamOn, 3, 'A', out.tilt_for_1pct, 's').A;
}
if (stage === 'thickA') {
  out.thick = [];
  for (let k = -30; k <= 30; k++) { const s = 1 + k * 0.0005; const st = S.pairedStack(7, 21, s); out.thick.push({ err_pct: +(k * 0.05).toFixed(2), A_623: fixedA(st, lamOn, 62.3).A }); if (k % 10 === 0) log('k ' + k); }
  for (const s of [1.0025, 0.9975, 1.005, 0.995, 1.01, 1.04]) out['A_thick_' + s] = fixedA(S.pairedStack(7, 21, s), lamOn, 62.3).A;
  const pk1 = S.peak(S.pairedStack(7, 21, 1.01), S.gpAt(62.3), lamOn + 12, 6, 'A'); out.shift_per_pct = pk1.wl - lamOn;
  const pkm = S.peak(S.pairedStack(7, 21, 0.99), S.gpAt(62.3), lamOn - 12, 6, 'A'); out.shift_minus1pct = pkm.wl - lamOn;
  const pk4 = S.peak(S.pairedStack(7, 21, 1.04), S.gpAt(62.3), lamOn + 48, 10, 'A'); out.shift_4pct = pk4.wl - lamOn;
}
if (stage === 'thickB') {
  out.best = [];
  for (const e of arg.split(',').map(Number)) { const st = S.pairedStack(7, 21, 1 + e / 100);
    let bestV = 0, bestA = -1; for (let V = 0; V <= 180; V += 6) { const q = fixedA(st, lamOn, V).A; if (q > bestA) { bestA = q; bestV = V; } }
    let lo = Math.max(0, bestV - 6), hi = Math.min(180, bestV + 6);
    for (let i = 0; i < 14; i++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; if (fixedA(st, lamOn, m1).A < fixedA(st, lamOn, m2).A) lo = m1; else hi = m2; }
    const Vb = (lo + hi) / 2; out.best.push({ err_pct: e, V_best: Vb, A_best: fixedA(st, lamOn, Vb).A, A_623: fixedA(st, lamOn, 62.3).A }); log('e ' + e); }
}
if (stage === 'dop') {
  const n0 = Number(arg); const st = S.pairedStack().map((l) => (l.type === 'graphene' ? { ...l, n0_cm2: n0 } : l));
  const Vc = 62.3 - 24.1 * n0 / 1e12;
  out.model = model(st, {}, Vc - 8, Vc + 8, 3001.7);
  out.sweep = []; let g = 3000.5;
  for (let V = 0; V <= 180.0001; V += 5) { const t = S.peak(st, S.gpAt(V), g, out.sweep.length ? 4 : 10, 'A'); g = t.wl; out.sweep.push({ V, A_tr: t.A, A_fixed: fixedA(st, out.model.wl_on, V).A }); }
}
if (stage === 'eps39') { out.model = model(P, { epsG: 3.9 }, 52, 67); }
if (stage === 'loss') {
  const [kL, kH] = arg.split(',').map(Number);
  const st = S.pairedStack().map((l) => { if (l.type === 'graphene') return l; if (Math.abs(l.n.re - 1.45) < 1e-9) return { ...l, n: { re: 1.45, im: kL } }; return { ...l, n: { re: 2.4, im: kH } }; });
  out.model = model(st, {}, 55, 95);
  const m = out.model, gp = S.gpAt(m.Vcc);
  out.A_graphene_on = C.computeFieldAbsorption([m.wl_on], 1, 1.5, st, 0, 's', gp, 0)[0] + C.computeFieldAbsorption([m.wl_on], 1, 1.5, st, 0, 's', gp, 1)[0];
}
if (stage === 'spectra') {
  out.spectra = {}; for (const V of [0, 62.3, 180]) { const w = [], a = []; for (let x = 2975; x <= 3025.0001; x += 0.25) { w.push(+x.toFixed(2)); a.push(fixedA(P, x, V).A); } out.spectra['V' + V] = { wl: w, A: a }; }
  const w = [], r = []; for (let x = 2200; x <= 3900; x += 1) { w.push(x); r.push(fixedA(P, x, 62.3).R); } out.stopband = { wl: w, R: r };
}
if (stage === 'drude') {
  const orig = C.grapheneSigma;
  C.grapheneSigma = (E_, mu_, T_, G_) => { const s = orig(E_, mu_, T_, G_); return { re: s.re - C.SIGMA0 * C.grapheneG(E_ / 2, Math.abs(mu_), T_), im: s.im }; };
  const tr = S.peak(P, S.gpAt(180), 2997.4, 4, 'A'); const fx = fixedA(P, lamOn, 180);
  out.drude180 = { A_tracked: tr.A, A_fixed: fx.A, wl: tr.wl };
  C.grapheneSigma = orig;
  const r180 = S.peak(P, S.gpAt(180), 2997.4, 2, 'A'); const g = r180.g[0], E = C.EV_NM / r180.wl, G = g.Gamma_meV * 1e-3, mu = g.mu_eV;
  const tot = C.grapheneSigma(E, mu, T_eV, G); const pref = (2 * C.E2_OVER_HBAR / Math.PI) * T_eV * Math.log(2 * Math.cosh(mu / (2 * T_eV)));
  out.sig180 = { ReTot: tot.re / C.SIGMA0, ReDrude: pref * G / (E * E + G * G) / C.SIGMA0, EFxG: mu * G, A_tr: r180.A };
}
function interBroad(E, mu, T, G) {
  mu = Math.abs(mu); const om2 = { re: E * E - G * G, im: 2 * E * G };
  const Lam = 2 * Math.hypot(E, G) + 2 * mu + 60 * T + 3; let Ire = 0, Iim = 0;
  const seg = (a, b, n) => { const h = (b - a) / n; for (let i = 0; i <= n; i++) { const e = a + i * h; const w = (i === 0 || i === n) ? 0.5 * h : h;
    const g = C.grapheneG(e, mu, T); const dr = om2.re - 4 * e * e, di = om2.im; const d2 = dr * dr + di * di; Ire += w * g * dr / d2; Iim += w * g * (-di) / d2; } };
  seg(0, 1.0, 40000); seg(1.0, Lam, 4000);
  const nu = { re: 2 * Lam + E, im: G }, de = { re: 2 * Lam - E, im: -G }; const dd = de.re ** 2 + de.im ** 2;
  const q = { re: (nu.re * de.re + nu.im * de.im) / dd, im: (nu.im * de.re - nu.re * de.im) / dd };
  const lg = { re: Math.log(Math.hypot(q.re, q.im)), im: Math.atan2(q.im, q.re) };
  const inv4 = { re: E / (4 * (E * E + G * G)), im: -G / (4 * (E * E + G * G)) };
  Ire += -(inv4.re * lg.re - inv4.im * lg.im); Iim += -(inv4.re * lg.im + inv4.im * lg.re);
  const OI = { re: E * Ire - G * Iim, im: E * Iim + G * Ire }; const k = C.E2_OVER_HBAR / Math.PI; return { re: -k * OI.im, im: k * OI.re };
}
if (stage === 'gbroad') {
  const E = C.EV_NM / 3000;
  for (const mu of [0.1, 0.3155]) { const pref = (2 * C.E2_OVER_HBAR / Math.PI) * T_eV * Math.log(2 * Math.cosh(mu / (2 * T_eV)));
    const s0 = C.grapheneSigma(E, mu, T_eV, 1e-6); const ib = interBroad(E, mu, T_eV, 1e-6);
    out['check_mu' + mu] = { ref_re: (s0.re - pref * 1e-6 / (E * E)) / C.SIGMA0, ref_im: (s0.im - pref / E) / C.SIGMA0, new_re: ib.re / C.SIGMA0, new_im: ib.im / C.SIGMA0 }; }
  const orig = C.grapheneSigma; const cache = new Map();
  C.grapheneSigma = (E_, mu_, T_, G_) => { const key = E_ + '|' + Math.abs(mu_) + '|' + G_; if (cache.has(key)) return cache.get(key);
    const pref = (2 * C.E2_OVER_HBAR / Math.PI) * T_ * Math.log(2 * Math.cosh(Math.abs(mu_) / (2 * T_)));
    const ib = interBroad(E_, mu_, T_, G_); const r = { re: pref * G_ / (E_ * E_ + G_ * G_) + ib.re, im: pref * E_ / (E_ * E_ + G_ * G_) + ib.im }; cache.set(key, r); return r; };
  out.model = model(P, {}, 50, 65, 3001);
  const pk = S.peak(P, S.gpAt(180), out.model.wl180, 2, 'A'); const g = pk.g[0];
  out.ReInter180 = interBroad(C.EV_NM / pk.wl, g.mu_eV, T_eV, g.Gamma_meV * 1e-3).re / C.SIGMA0;
  C.grapheneSigma = orig;
}
require('fs').writeFileSync(__dirname + `/rc_${stage}${arg ? '_' + arg.replace(/,/g, '_') : ''}.json`, JSON.stringify(out));
log('done');
