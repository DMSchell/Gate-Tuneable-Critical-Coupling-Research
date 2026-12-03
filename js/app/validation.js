// js/app/validation.js — part of the simulator app (see state.js for overview).

// ---- validation suite — run runGrapheneValidation() in the console ----
//MARK: validation
//   1: Bragg ground truth (≈0.954)     2a: 0.02241 = πα/(1+πα/2)²   2b: ≈0
//   3a: 1.000  3b: −0.0593             4: < 0.01    5b ≪ 5a         6: ≥ 0
//   7–11 (v4): gate electrostatics and the gate-sheet placement; thresholds in labels
function runGrapheneValidation() {
  const out = {};
  const air = { re: 1, im: 0 };

  { // 1. regression: no graphene → legacy path must match v1
    const wl = linspace(300, 900, 400);
    const r = solveTMM(wl, 1.0, 1.5, defaultLayers().map((l) => ({ n: { re: l.n, im: l.k }, d: l.d })), 0, 's');
    out['1. Bragg R(550) [≈ v1 value]'] = r.R[nearestIndex(wl, 550)].toFixed(4);
  }
  { // 2. freestanding sheet, Vg=0, θ=0, T→0 (v4: the paper states T→0; at the
    //    default 300 K the Drude term adds absorption and A = 0.02246, not 0.02241)
    const L = [{ n: air, d: 100 }, { type: 'graphene', Vg: 0 }, { n: air, d: 100 }];
    const cold = { T_K: 1e-3 };
    const s = solveTMM([550], 1, 1, L, 0, 's', cold);
    const p = solveTMM([550], 1, 1, L, 0, 'p', cold);
    out['2a. freestanding A [0.02241]'] = s.A[0].toFixed(5);
    out['2b. |A_s − A_p| [≈0]'] = Math.abs(s.A[0] - p.A[0]).toExponential(2);
  }
  { // 3. Kubo vs T→0 closed form (μ=0.3 eV, ħω=1 eV)
    const sg = grapheneSigma(1.0, 0.3, 1e-5, 1e-9);
    const imExpect = 4 * 0.3 / Math.PI - Math.log(1.6 / 0.4) / Math.PI;
    out['3a. Re σ/σ0 [1.000]'] = (sg.re / SIGMA0).toFixed(4);
    out[`3b. Im σ/σ0 [${imExpect.toFixed(4)}]`] = (sg.im / SIGMA0).toFixed(4);
  }
  { // 4. boundary-condition vs 0.34 nm effective-medium film, inside the cavity
    const gp = GRAPHENE_DEFAULTS, T_eV = KB_EV * gp.T_K, Vg = 60;
    const { mu_eV } = grapheneGate(Vg, gp);
    const { Gamma_eV } = grapheneScattering(mu_eV, T_eV, gp);
    const H = { re: N_HIGH, im: 0 }, Lo = { re: N_LOW, im: 0 };
    const dH = 3000 / (4 * N_HIGH), dL = 3000 / (4 * N_LOW);
    const mirror = [];
    for (let i = 0; i < 7; i++) mirror.push({ n: i % 2 ? Lo : H, d: i % 2 ? dL : dH });
    let maxDiff = 0;
    for (let k = 0; k <= 160; k++) {
      const wl = 2600 + k * 5;
      const bc = solveTMM([wl], 1, 1.5,
        [...mirror, { n: Lo, d: dL }, { type: 'graphene', Vg }, { n: Lo, d: dL }, ...mirror], 0, 's', gp);
      const sig = grapheneSigma(EV_NM / wl, mu_eV, T_eV, Gamma_eV);
      const em = solveTMM([wl], 1, 1.5,
        [...mirror, { n: Lo, d: dL }, { n: grapheneEffectiveIndex(sig, wl), d: 0.34 }, { n: Lo, d: dL }, ...mirror], 0, 's');
      maxDiff = Math.max(maxDiff, Math.abs(bc.A[0] - em.A[0]));
    }
    out['4. max|A_BC − A_effmed| [<0.01]'] = maxDiff.toExponential(2);
  }
  { // 5. Pauli blocking at λ = 4 µm (ħω = 0.31 eV)
    const mk = (Vg) => [{ n: air, d: 100 }, { type: 'graphene', Vg }, { n: air, d: 100 }];
    out['5a. A(4µm), Vg=8V unblocked [≈0.021]'] = solveTMM([4000], 1, 1, mk(8), 0, 's').A[0].toFixed(4);
    out['5b. A(4µm), Vg=100V blocked [≈0.002]'] = solveTMM([4000], 1, 1, mk(100), 0, 's').A[0].toFixed(4);
  }
  { // 6. no negative absorption at 45°, both pols, graphene inside the Bragg stack
    const layers = defaultLayers().map((l) => ({ n: { re: l.n, im: l.k }, d: l.d }));
    layers.splice(4, 0, { type: 'graphene', Vg: 30 });
    const wl = linspace(300, 900, 200);
    let minA = 1;
    for (const pol of ['s', 'p']) {
      const r = solveTMM(wl, 1, 1.5, layers, 45, pol);
      for (const a of r.A) minA = Math.min(minA, a);
    }
    out['6. min A @45° [≥ 0]'] = minA.toExponential(2);
  }
  { // 7. finite-T μ(n): degenerate limit and round trip
    let worst = 0;
    for (const n of [1e15, 1e16, 7.5e16]) {
      const a = grapheneMuT0(n, 1e6), b = grapheneMuFiniteT(n, KB_EV * 1e-3, 1e6);
      worst = Math.max(worst, Math.abs((b - a) / a));
    }
    const T = KB_EV * 300, mu = 0.18;
    const rt = grapheneMuFiniteT(grapheneDensityFiniteT(mu, T, 1e6), T, 1e6);
    out['7a. μ(T→0) vs Eq.(17) [<1e-6]'] = worst.toExponential(2);
    out['7b. μ → n → μ, 300 K [<1e-6]'] = Math.abs((rt - mu) / mu).toExponential(2);
  }
  { // 8. quantum capacitance vs Fang et al. (2007) closed form
    const T = KB_EV * 300, hv = (HBAR / E_CHARGE) * 1e6, h = 1e-5;
    let worst = 0;
    for (const mu of [0.05, 0.2, 0.3]) {
      const dn = (grapheneDensityFiniteT(mu + h, T, 1e6) - grapheneDensityFiniteT(mu - h, T, 1e6)) / (2 * h);
      const ana = (2 * T / (Math.PI * hv * hv)) * Math.log(2 * (1 + Math.cosh(mu / T)));
      worst = Math.max(worst, Math.abs((dn - ana) / ana));
    }
    out['8. dn/dμ vs Fang C_Q [<1e-6]'] = worst.toExponential(2);
  }
  { // 9. reachable E_F at fixed oxide FIELD is thickness-independent (Gauss)
    const EF = [285, 517.24, 1000].map((t_nm) => {
      const Cg = (EPS0 * 3.9) / (t_nm * 1e-9);
      return grapheneGatePair(3.5e8 * t_nm * 1e-9, Cg, GRAPHENE_DEFAULTS).A.mu_eV;
    });
    out['9. E_F spread at 3.5 MV/cm vs t_ox [<1e-2]'] =
      ((Math.max(...EF) - Math.min(...EF)) / EF[0]).toExponential(2);
  }
  { // 10. sheet at an ASYMMETRIC interface vs Hanson (2008) Eqs. (33)–(34)
    // Hanson uses e^{+jωt}: σ_H = conj(σ). R, T are powers, so convention-safe.
    const n1 = 1.0, n2 = 1.5, gp = GRAPHENE_DEFAULTS, T_eV = KB_EV * gp.T_K;
    let worst = 0;
    for (const Vg of [0, 40]) for (const wl of [3000, 4000]) {
      const { mu_eV } = grapheneGate(Vg, gp);
      const { Gamma_eV } = grapheneScattering(mu_eV, T_eV, gp);
      const s = grapheneSigma(EV_NM / wl, mu_eV, T_eV, Gamma_eV);
      const e1 = ETA0 / n1, e2 = ETA0 / n2;
      const den = { re: e2 + e1 + e1 * e2 * s.re, im: -e1 * e2 * s.im };
      const num = { re: e2 - e1 - e1 * e2 * s.re, im: e1 * e2 * s.im };
      const d2 = den.re * den.re + den.im * den.im;
      const Rh = (num.re * num.re + num.im * num.im) / d2;
      const Th = (n2 / n1) * (4 * e2 * e2) / d2;
      const r = solveTMM([wl], n1, n2, [{ type: 'graphene', Vg }], 0, 's', gp);
      worst = Math.max(worst, Math.abs(r.R[0] - Rh), Math.abs(r.T[0] - Th));
    }
    out['10. R,T vs Hanson (33)–(34), n0=1/ns=1.5 [<1e-12]'] = worst.toExponential(2);
  }
  { // 11. gate sheet at the field node (paired model, as in the paper)
    const H = { re: N_HIGH, im: 0 }, Lo = { re: N_LOW, im: 0 };
    const dH = 3000 / (4 * N_HIGH), dL = 3000 / (4 * N_LOW);
    const mir = (k) => Array.from({ length: k }, (_, i) => (i % 2 === 0 ? { n: H, d: dH } : { n: Lo, d: dL }));
    const two = [...mir(7), { n: Lo, d: dL, epsDC: 3.9 }, { type: 'graphene', pair: 'g', role: 'A' },
                 { n: Lo, d: dL, epsDC: 3.9 }, { type: 'graphene', pair: 'g', role: 'B' }, ...mir(21)];
    for (const Vg of [0, 62.3]) {
      const gp = { ...GRAPHENE_DEFAULTS, pairVoltages: { g: Vg } };
      const pk = refinePeak((w) => solveTMM([w], 1, 1.5, two, 0, 's', gp).A[0], 3001, 8, 1e-5);
      const r = solveTMM([pk], 1, 1.5, two, 0, 's', gp);
      const aAct = computeFieldAbsorption([pk], 1, 1.5, two, 0, 's', gp, 0)[0];
      const aGate = computeFieldAbsorption([pk], 1, 1.5, two, 0, 's', gp, 1)[0];
      out[`11a. Vg=${Vg}: A_gate / A_active [<1e-4]`] = (aGate / aAct).toExponential(2);
      out[`11b. Vg=${Vg}: |ΣA_field − (1−R−T)| [<1e-12]`] = Math.abs(aAct + aGate - r.A[0]).toExponential(2);
    }
  }

  console.table(out);
  return out;
}
