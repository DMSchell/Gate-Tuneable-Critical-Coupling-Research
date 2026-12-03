// js/paper-figures/fig3d-doping.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 3d — residual doping on both sheets of the pair
  // ======================================================================
  async function runDoping(report) {
    const t = currentTarget({ needPair: true });
    const e = env(), s = sweepSettings();
    const nV = Math.max(parseInt($('pf-dop-pts').value) || 25, 3);
    const n0s = $('pf-dop-list').value.trim().split(/[,\s]+/).map(Number).filter(isFinite);
    if (!n0s.length) throw new Error('Enter at least one doping value.');
    const vgs = linspace(s.vgMin, s.vgMax, nV);

    const withDoping = (Vg, n0) => {
      const st = stackAt(t, Vg);
      st.layers = st.layers.map((l) => (l.type === 'graphene' && l.pair === t.id ? { ...l, n0_cm2: n0 * 1e12 } : l));
      return st;
    };
    const series = [], legend = [], lines = [];
    for (let k = 0; k < n0s.length; k++) {
      const n0 = n0s[k];
      const tag = n0 === 0 ? 'no residual doping' : `${n0 > 0 ? '+' : '−'}${Math.abs(n0)}×10¹² cm⁻²`;
      const peakAt = (V, seed, win, nc) => findPeak((w) => A1(withDoping(V, n0), w, e).A[0], seed, win, nc);
      const At = [], wls = [];
      let guess = s.wlProbe;
      for (let i = 0; i < nV; i++) {
        report(`${tag}: V_g = ${vgs[i].toFixed(1)} V (${i + 1}/${nV})…`); await tick();
        const pk = i === 0 ? peakAt(vgs[i], guess, s.window, 121) : peakAt(vgs[i], guess, 6, 25);
        guess = pk.wl; At.push(pk.val); wls.push(pk.wl);
      }
      // critical-coupling bias: golden refinement around the best grid point
      let bi = 0; At.forEach((v, i) => { if (v > At[bi]) bi = i; });
      const a = vgs[Math.max(0, bi - 1)], b = vgs[Math.min(nV - 1, bi + 1)];
      const r = await goldenMax((V) => peakAt(V, wls[bi], 6, 25).val, a, b, 10,
        (j) => report(`${tag}: refining critical-coupling bias ${j + 1}/10…`));
      const sty = SERIES[k % SERIES.length];
      series.push({ xs: vgs, ys: At, color: sty.color, dash: sty.dash });
      legend.push({ label: tag, color: sty.color, dash: sty.dash });
      lines.push(`${tag}: peak A = ${r.val.toFixed(4)} at V_cc ≈ ${r.x.toFixed(1)} V; A = ${At[nV - 1].toFixed(3)} at ${vgs[nV - 1].toFixed(1)} V (tracked)`);
    }
    drawLineChart('pf-dop-chart', {
      H: 300, x: { min: s.vgMin, max: s.vgMax, label: 'V_g (V)' }, y: { min: 0, max: 1 }, series,
    });
    $('pf-dop-legend').innerHTML = legendHTML(legend);
    $('pf-dop-readout').innerHTML = lines.join('<br>') +
      `<br><span class="hint">n₀ is applied to both sheets of pair "${t.id}" (electrons positive); the layer list is not changed.</span>`;
  }

  Object.assign(PF, { runDoping });
})();
