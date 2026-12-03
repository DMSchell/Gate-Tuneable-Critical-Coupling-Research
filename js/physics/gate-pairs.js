// js/physics/gate-pairs.js — Gate pairs: finite-T carrier density, capacitance, doping resolution.

// -------- gate pairs -------------------------------------------------
//MARK: gate pairs
// gate-pair.js — drop-in extension for tmm-physics.js
// Graphene–oxide–graphene gate: the two sheets are gated against each other,
// the oxide is whatever dielectric sits between them in the stack, μ(n) is the
// finite-T Hanson Eq. (2) relation (inverted numerically), and the graphene
// quantum capacitance of BOTH plates is included.
//
// Requires from tmm-physics.js: E_CHARGE, HBAR, EPS0, KB_EV, simpson.
// Nothing in the optical path (grapheneSigma, interface matrices, solveTMM's
// matrix loop) changes: sheets still enter through σ(ω, μ, Γ, T) only.

// ---- 1. Carrier density at finite T (Hanson 2008, Eq. 2) ----------------
// n(μ,T) = (2/(π ħ² v_F²)) ∫₀^∞ ε [f(ε−μ) − f(ε+μ)] dε ,  f(x) = 1/(e^{x/kT}+1)
// Energies in eV, returns m⁻². μ ≥ 0 here; sign is applied by the caller.
function fermi(x_eV, T_eV) {              // overflow-safe: exp(+∞) → Infinity → 1/∞ = 0
  return 1 / (1 + Math.exp(x_eV / T_eV));
}
function grapheneDensityFiniteT(mu_eV, T_eV, vF) {
  const hv = (HBAR / E_CHARGE) * vF;
  const pref = 2 / (Math.PI * hv * hv);
  const T = Math.max(T_eV, 1e-6);
  const cut = mu_eV + 40 * T;
  const f = (e) => e * (fermi(e - mu_eV, T) - fermi(e + mu_eV, T));

  const pts = [0, Math.max(0, mu_eV - 12 * T), mu_eV + 12 * T, cut]
    .filter((x, i, a) => x >= 0 && (i === 0 || x > a[i - 1] + 1e-12));
  let I = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const w = pts[i + 1] - pts[i];
    const n0 = Math.max(200, Math.ceil(40 * w / T));
    I += simpson(f, pts[i], pts[i + 1], n0 % 2 ? n0 + 1 : n0);
  }
  return pref * I;
}

// T = 0 closed form (your Eq. 14) — kept as initial guess and regression path
function grapheneMuT0(n_m2, vF) {
  return (HBAR / E_CHARGE) * vF * Math.sqrt(Math.PI * Math.abs(n_m2)) * Math.sign(n_m2);
}

// ---- 2. Invert n(μ,T) → μ(n,T) by bisection (n(μ) is monotone in μ) --------
// Signed: electrons → +μ, holes → −μ (σ(μ) = σ(−μ) so optics don't care, but
// the voltage balance below does).
function grapheneMuFiniteT(n_m2, T_eV, vF) {
  const s = Math.sign(n_m2) || 0;
  const nAbs = Math.abs(n_m2);
  if (nAbs < 1e6) return 0;
  const mu0 = Math.abs(grapheneMuT0(nAbs, vF));
  let lo = 0, hi = mu0 + 10 * T_eV + 1e-3;
  for (let it = 0; it < 80; it++) {
    const mid = 0.5 * (lo + hi);
    if (grapheneDensityFiniteT(mid, T_eV, vF) < nAbs) lo = mid; else hi = mid;
    if (hi - lo < 1e-9) break;
  }
  return s * 0.5 * (lo + hi);
}

// ---- 3. Gate capacitance from the stack itself ----------------------------
// Dielectric layers between the two sheets act in series:
//   1/C_g = Σ d_i / (ε0 εDC_i)
// Each dielectric layer needs a DC permittivity `epsDC` (SiO2 ≈ 3.9). This is
// NOT n²: at optical ω, SiO2 has n² ≈ 2.1. If a layer lacks epsDC we refuse
// rather than guess — silently using n² would understate C_g by ~2×.
function gateCapacitanceFromLayers(layersBetween) {
  let invC = 0, t_m = 0;
  for (const L of layersBetween) {
    if (!(L.epsDC > 0)) throw new Error('gate: dielectric layer between paired sheets lacks epsDC');
    const d_m = L.d * 1e-9;
    invC += d_m / (EPS0 * L.epsDC);
    t_m += d_m;
  }
  if (invC === 0) throw new Error('gate: paired sheets are coincident (no oxide between them)');
  return { Cg_Fm2: 1 / invC, t_ox_m: t_m };
}

// ---- 4. Voltage balance for a graphene/oxide/graphene capacitor -----------
// Sheet A gets +n, sheet B gets −n (on top of any intrinsic n0_A, n0_B).
//   V_g = e n / C_g + [μ(n0_A + n) − μ(n0_B − n)] / e
// The bracket is the quantum-capacitance term; with a metal gate it would be
// a single μ, with two graphene plates it is (for n0 = 0) 2μ(n).
// F(n) is monotone increasing in n → bisection on n.
const _pairCache = new Map();
function grapheneGatePair(Vg, Cg_Fm2, gp, n0A_m2 = 0, n0B_m2 = 0) {
  const key = [Vg, Cg_Fm2, gp.T_K, gp.vF, n0A_m2, n0B_m2].join('|');
  const hit = _pairCache.get(key); if (hit) return hit;
  if (_pairCache.size > 5000) _pairCache.clear();
  const res = _grapheneGatePairUncached(Vg, Cg_Fm2, gp, n0A_m2, n0B_m2);
  _pairCache.set(key, res); return res;
}
function _grapheneGatePairUncached(Vg, Cg_Fm2, gp, n0A_m2, n0B_m2) {
  const T_eV = KB_EV * gp.T_K;
  const muOf = (n) => grapheneMuFiniteT(n, T_eV, gp.vF);
  const F = (n) => (E_CHARGE * n) / Cg_Fm2 + (muOf(n0A_m2 + n) - muOf(n0B_m2 - n)) - Vg;

  const nGeo = (Cg_Fm2 * Vg) / E_CHARGE;
  let lo = Math.min(0, nGeo) - 1e10, hi = Math.max(0, nGeo) + 1e10;
  for (let it = 0; it < 100; it++) {
    const mid = 0.5 * (lo + hi);
    if (F(mid) < 0) lo = mid; else hi = mid;
    if (Math.abs(hi - lo) < 1e6) break;
  }
  const n = 0.5 * (lo + hi);
  const nA = n0A_m2 + n, nB = n0B_m2 - n;
  return {
    n_m2: n,
    A: { n_m2: nA, mu_eV: muOf(nA) },
    B: { n_m2: nB, mu_eV: muOf(nB) },
    V_oxide: (E_CHARGE * n) / Cg_Fm2,
    V_quantum: muOf(nA) - muOf(nB),
  };
}

// ---- 5. Resolve every graphene sheet's μ from the layer list -------------
// Layer syntax (superset of the old one):
//   { type:'graphene', Vg }
//   { type:'graphene', pair:'g', role:'A'|'B', n0_cm2 } → paired sheets; Vg is
//        read from pairVoltages[pair] and applied A(+) vs B(−).
// Returns an array aligned with the graphene layers in order of appearance.
function resolveGrapheneDoping(layers, gp, pairVoltages = {}) {
  const gIdx = [];                        // indices of graphene entries in `layers`
  layers.forEach((L, i) => { if (L.type === 'graphene') gIdx.push(i); });
  const out = new Array(gIdx.length);

  // group paired sheets
  const pairs = {};
  gIdx.forEach((li, k) => {
    const L = layers[li];
    if (L.pair) (pairs[L.pair] = pairs[L.pair] || []).push({ k, li, L });
  });

  for (const [id, members] of Object.entries(pairs)) {
    if (members.length !== 2) throw new Error(`gate: pair '${id}' must have exactly 2 sheets`);
    const a = members.find((m) => m.L.role !== 'B'), b = members.find((m) => m !== a);
    const [first, second] = a.li < b.li ? [a, b] : [b, a];
    const between = layers.slice(first.li + 1, second.li).filter((L) => L.type !== 'graphene');
    if (between.length !== second.li - first.li - 1)
      throw new Error(`gate: another graphene sheet lies between pair '${id}'`);
    const { Cg_Fm2, t_ox_m } = gateCapacitanceFromLayers(between);
    const Vg = pairVoltages[id] ?? 0;
    const sol = grapheneGatePair(Vg, Cg_Fm2, gp, (a.L.n0_cm2 || 0) * 1e4, (b.L.n0_cm2 || 0) * 1e4);
    const common = { pair: id, Vg, Cg_Fm2, t_ox_nm: t_ox_m * 1e9,
                     E_oxide_MVcm: sol.V_oxide / (t_ox_m * 1e2) / 1e6,
                     V_oxide: sol.V_oxide, V_quantum: sol.V_quantum };
    out[a.k] = { ...common, role: 'A', n_m2: sol.A.n_m2, mu_eV: sol.A.mu_eV };
    out[b.k] = { ...common, role: 'B', n_m2: sol.B.n_m2, mu_eV: sol.B.mu_eV };
  }

  // unpaired sheets: legacy external-plate model (unchanged numbers)
  gIdx.forEach((li, k) => {
    if (out[k]) return;
    const { n_m2, mu_eV } = grapheneGate(layers[li].Vg || 0, gp);
    out[k] = { pair: null, Vg: layers[li].Vg || 0, n_m2, mu_eV };
  });
  return out;
}
