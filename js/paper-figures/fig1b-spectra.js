// js/paper-figures/fig1b-spectra.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 1b — absorption spectra at several V_g
  // ======================================================================
  async function runSpectra(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const vOn = vOnOf(t);
    const listTxt = $('pf-spec-vgs').value.trim();
    const vgs = listTxt ? listTxt.split(/[,\s]+/).map(Number).filter(isFinite) : [s.vgMin, vOn, s.vgMax];
    if (!vgs.length) throw new Error('Enter at least one V_g.');
    let wlMin = optNum('pf-spec-wlmin'), wlMax = optNum('pf-spec-wlmax');
    if (wlMin == null || wlMax == null) {
      report('Locating λ_on…'); await tick();
      const lon = lambdaOn(t, e, s);
      if (wlMin == null) wlMin = Math.round(lon - 20);
      if (wlMax == null) wlMax = Math.round(lon + 20);
    }
    const nPts = Math.max(parseInt($('pf-spec-pts').value) || 400, 10);
    const wl = linspace(wlMin, wlMax, nPts);

    const series = [], legend = [], lines = [], peaks = [];
    for (let k = 0; k < vgs.length; k++) {
      report(`Spectrum ${k + 1}/${vgs.length} (V_g = ${vgs[k]} V)…`); await tick();
      const st = stackAt(t, vgs[k]);
      const r = solveTMM(wl, e.n0, e.ns, st.layers, e.theta, e.pol, st.gp);
      const sty = SERIES[k % SERIES.length];
      series.push({ xs: wl, ys: r.A, color: sty.color, dash: sty.dash });
      legend.push({ label: `A at ${vgs[k]} V`, color: sty.color, dash: sty.dash });
      // refined peak + FWHM for the readout
      const f = (w) => A1(st, w, e).A[0];
      let bi = 0; for (let i = 1; i < r.A.length; i++) if (r.A[i] > r.A[bi]) bi = i;
      const pk = findPeak(f, wl[bi], 2 * (wl[1] - wl[0]), 9);
      const fw = fwhm(f, pk.wl, pk.val, 1);
      peaks.push(pk.wl);
      lines.push(`V_g = ${vgs[k]} V: A_max = ${pk.val.toFixed(4)} at λ = ${pk.wl.toFixed(2)} nm, FWHM = ${fw.width.toFixed(2)} nm`);
    }
    drawLineChart('pf-spec-chart', { H: 300, x: { min: wlMin, max: wlMax, label: 'Wavelength (nm)' }, y: { min: 0, max: 1 }, series });
    $('pf-spec-legend').innerHTML = legendHTML(legend);
    lines.push(`Resonance shift across these biases: ${(Math.max(...peaks) - Math.min(...peaks)).toFixed(2)} nm`);
    $('pf-spec-readout').innerHTML = lines.join('<br>');
  }

  Object.assign(PF, { runSpectra });
})();
