
const S = require('./common.js'); const C = S.C; const P = S.pairedStack();
const gp = Object.assign({}, C.GRAPHENE_DEFAULTS, S.gpAt(62.3));
const pk = S.peak(P, S.gpAt(62.3), 3001.7, 2, 'A'); const wl = pk.wl; const T_eV = C.KB_EV * 300;
const doping = C.resolveGrapheneDoping(P, gp, gp.pairVoltages);
const media = [], iface = []; let pend = null, gk = 0;
for (const L of P) { if (L.type === 'graphene') { const { mu_eV } = doping[gk++]; const { Gamma_eV } = C.grapheneScattering(mu_eV, T_eV, gp); const s = C.grapheneSigma(C.EV_NM / wl, mu_eV, T_eV, Gamma_eV); pend = pend ? C.cAdd(pend, s) : s; } else { iface.push(pend); pend = null; media.push(L); } }
iface.push(pend);
const nFull = [{ re: 1, im: 0 }, ...media.map((l) => l.n), { re: 1.5, im: 0 }];
const cosL = nFull.map((n) => C.cosThetaInLayer(1, 0, n));
let M = [[{ re: 1, im: 0 }, { re: 0, im: 0 }], [{ re: 0, im: 0 }, { re: 1, im: 0 }]]; const prefixes = [];
const k0 = 2 * Math.PI / wl;
for (let i = 0; i < nFull.length - 1; i++) {
  const ni = nFull[i], nj = nFull[i + 1]; let D;
  if (iface[i]) D = C.grapheneInterfaceMatrix(ni, nj, cosL[i], cosL[i + 1], 's', iface[i]);
  else { const [r, t] = C.fresnelRT(ni, nj, cosL[i], cosL[i + 1], 's'); D = [[C.cDiv({ re: 1, im: 0 }, t), C.cDiv(r, t)], [C.cDiv(r, t), C.cDiv({ re: 1, im: 0 }, t)]]; }
  M = C.matMul2(M, D); prefixes.push(M);           // amplitudes at START of medium i+1
  if (i < nFull.length - 2) { const ph = C.cScaleR(C.cMul(nj, cosL[i + 1]), k0 * media[i].d);
    M = C.matMul2(M, [[C.cExp({ re: ph.im, im: -ph.re }), { re: 0, im: 0 }], [{ re: 0, im: 0 }, C.cExp({ re: -ph.im, im: ph.re })]]); }
}
const r = C.cDiv(M[1][0], M[0][0]);
const out = { wl, A: pk.A, z: [], E2: [], layers: [], sheets: [] };
// incident side
for (let k = 40; k >= 1; k--) { const z = -k * 25; const ph = k0 * z; const e = C.cAdd({ re: Math.cos(ph), im: Math.sin(ph) }, C.cMul(r, { re: Math.cos(-ph), im: Math.sin(-ph) })); out.z.push(z); out.E2.push(C.cAbs2(e)); }
let z0 = 0;
for (let i = 0; i < media.length; i++) {
  const inv = C.cInv2(prefixes[i]); const a = C.cAdd(C.cMul(inv[0][0], { re: 1, im: 0 }), C.cMul(inv[0][1], r)), b = C.cAdd(C.cMul(inv[1][0], { re: 1, im: 0 }), C.cMul(inv[1][1], r));
  const n = media[i].n.re, d = media[i].d; out.layers.push({ z0, d, n });
  if (iface[i]) out.sheets.push(z0);
  for (let k = 0; k <= 40; k++) { const z = d * k / 40; const ph = k0 * n * z;
    const e = C.cAdd(C.cMul(a, { re: Math.cos(ph), im: Math.sin(ph) }), C.cMul(b, { re: Math.cos(-ph), im: Math.sin(-ph) })); out.z.push(z0 + z); out.E2.push(C.cAbs2(e)); }
  z0 += d;
}
if (iface[media.length]) out.sheets.push(z0);
const invS = C.cInv2(prefixes[media.length]); const tA = C.cAdd(C.cMul(invS[0][0], { re: 1, im: 0 }), C.cMul(invS[0][1], r));
for (let k = 1; k <= 40; k++) { const z = k * 25; const ph = k0 * 1.5 * z; out.z.push(z0 + z); out.E2.push(C.cAbs2(C.cMul(tA, { re: Math.cos(ph), im: Math.sin(ph) }))); }
out.t_check = 1.5 * C.cAbs2(tA); out.T_solver = pk.T; out.r2 = C.cAbs2(r); out.R_solver = pk.R;
// field at the sheets from computeFieldAbsorption for cross-check
out.Afield = [0, 1].map((o) => C.computeFieldAbsorption([wl], 1, 1.5, P, 0, 's', S.gpAt(62.3), o)[0]);
require('fs').writeFileSync(__dirname + '/rc_field.json', JSON.stringify(out)); console.log('ok', out.sheets, out.t_check, out.T_solver, out.r2, out.R_solver);
