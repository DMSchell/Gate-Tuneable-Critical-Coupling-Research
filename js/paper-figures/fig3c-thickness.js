// js/paper-figures/fig3c-thickness.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 3c — defect-layer thickness error
  // ======================================================================
  // Default "defect" = the dielectric just before the active sheet plus every
  // dielectric between the active sheet and its counter-electrode (both L
  // halves in the paired preset), all scaled by the same fraction. Because
  // the back half is the gate oxide, C_g changes with it.
  function defectLayers(t) {
    const txt = $('pf-thick-layers').value.trim();
    if (txt) {
      const idx = txt.split(/[,\s]+/).map((v) => parseInt(v) - 1);
      idx.forEach((i) => {
        if (!(i >= 0 && i < layerState.length) || layerState[i].type === 'graphene')
          throw new Error(`Layer ${i + 1} is not a dielectric layer.`);
      });
      return idx;
    }
    const aIdx = t.kind === 'pair'
      ? layerState.findIndex((l) => l.type === 'graphene' && l.pair === t.id && l.role !== 'B')
      : t.idx;
    const out = [];
    if (aIdx > 0 && layerState[aIdx - 1].type !== 'graphene') out.push(aIdx - 1);
    if (t.kind === 'pair') {
      const bIdx = layerState.findIndex((l) => l.type === 'graphene' && l.pair === t.id && l.role === 'B');
      const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
      for (let i = lo + 1; i < hi; i++) if (layerState[i].type !== 'graphene' && !out.includes(i)) out.push(i);
    } else if (layerState[aIdx + 1] && layerState[aIdx + 1].type !== 'graphene') out.push(aIdx + 1);
    if (!out.length) throw new Error('Could not find the defect layers — list them by number.');
    return out.sort((a, b) => a - b);
  }

  async function runThickness(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const span = num('pf-thick-span', 1.5);
    const nP = Math.max(parseInt($('pf-thick-pts').value) || 13, 3);
    const best = $('pf-thick-best').checked;
    const idx = defectLayers(t);
    const vOn = vOnOf(t);
    report('Locating λ_on…'); await tick();
    const lon = lambdaOn(t, e, s);

    const scaled = (Vg, frac) => {
      const st = stackAt(t, Vg);
      idx.forEach((i) => { st.layers[i] = { ...st.layers[i], d: st.layers[i].d * (1 + frac) }; });
      return st;
    };
    const errs = linspace(-span, span, nP);
    const Afix = [], Abest = [], Vbest = [];
    for (let i = 0; i < nP; i++) {
      const frac = errs[i] / 100;
      report(`Error ${errs[i].toFixed(2)}% (${i + 1}/${nP})…`); await tick();
      Afix.push(A1(scaled(vOn, frac), lon, e).A[0]);
      if (best) {
        // coarse V_g grid, then golden refinement around the best grid point
        const g = (V) => A1(scaled(V, frac), lon, e).A[0];
        const grid = linspace(s.vgMin, s.vgMax, 10);
        let bi = 0, gv = grid.map((V, k) => { report(`Error ${errs[i].toFixed(2)}%: best-bias scan ${k + 1}/10…`); return g(V); });
        gv.forEach((v, k) => { if (v > gv[bi]) bi = k; });
        const a = grid[Math.max(0, bi - 1)], b = grid[Math.min(grid.length - 1, bi + 1)];
        const r = await goldenMax(g, a, b, 8, (k) => report(`Error ${errs[i].toFixed(2)}%: refining best bias ${k + 1}/8…`));
        const pick = r.val >= gv[bi] ? r : { x: grid[bi], val: gv[bi] };
        Abest.push(pick.val); Vbest.push(pick.x);
      }
    }
    // resonance pull per 1 %
    const f1 = (frac) => findPeak((w) => A1(scaled(vOn, frac), w, e).A[0], lon + 1200 * frac, 8, 33).wl;
    const pull = (f1(0.01) - f1(-0.01)) / 2;

    const series = [{ xs: errs, ys: Afix, color: '--accent-t' }];
    if (best) series.push({ xs: errs, ys: Abest, color: '--accent-a', dash: '4 3', marker: 'circle' });
    drawLineChart('pf-thick-chart', {
      H: 300,
      x: { min: -span, max: span, label: 'Error in defect-layer thickness (%)' },
      y: { min: 0, max: 1 },
      series,
    });

    const pick = (pct) => {
      const i = errs.findIndex((v) => Math.abs(v - pct) < 1e-6);
      return i < 0 ? null : i;
    };
    const quote = [-1, -0.5, -0.25, 0.25, 0.5, 1].map((p) => {
      const i = pick(p);
      if (i == null) return null;
      return `${p > 0 ? '+' : ''}${p}%: A = ${Afix[i].toFixed(3)}` + (best ? ` (best bias ${Abest[i].toFixed(3)} at ${Vbest[i].toFixed(1)} V)` : '');
    }).filter(Boolean);
    $('pf-thick-readout').innerHTML =
      `Scaled layers: ${idx.map((i) => i + 1).join(', ')} &nbsp; λ_on = ${lon.toFixed(3)} nm, V_g = ${vOn} V<br>` +
      `Resonance moves ${pull.toFixed(2)} nm per 1% thickness error<br>` +
      (quote.length ? quote.join('<br>') : `Grid does not land on ±0.25/0.5/1% — use an odd number of points with span 1.5 for those.`) +
      (best ? '' : `<br><span class="hint">Tick "best bias" to also search V_g at each thickness (slower: ~2–3 s per point).</span>`);
  }

  Object.assign(PF, { defectLayers, runThickness });
})();
