// js/paper-figures/fig2b-vg-log.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 2b — log-scale loss channels from the existing V_g sweep
  // ======================================================================
  function drawVgLogChart() {
    const svg = $('vg-log-chart');
    if (!svg) return;
    if (!vgSweepData.length) {
      drawLineChart('vg-log-chart', { H: 260, empty: 'Run a V_g sweep to see 1 − A, R and T on a log scale' });
      return;
    }
    const vgs = vgSweepData.map((p) => p.Vg);
    const loss = vgSweepData.map((p) => p.R + p.T);                 // = 1 − A, without the cancellation
    const all = [...loss, ...vgSweepData.map((p) => p.R), ...vgSweepData.map((p) => p.T)].filter((v) => v > 0);
    const kMin = Math.max(-12, Math.floor(Math.log10(Math.min(...all))));
    const idx = parseInt($('vg-probe-slider').value) || 0;
    drawLineChart('vg-log-chart', {
      H: 260,
      x: { min: vgs[0], max: vgs[vgs.length - 1], label: 'V_g (V)' },
      y: { min: Math.pow(10, kMin), max: 1, log: true },
      series: [
        { xs: vgs, ys: loss, color: '--accent-a', dash: '4 3' },
        { xs: vgs, ys: vgSweepData.map((p) => p.T), color: '--accent-t' },
        { xs: vgs, ys: vgSweepData.map((p) => p.R), color: '--accent-r' },
      ],
      vlines: [{ x: vgSweepData[Math.min(idx, vgSweepData.length - 1)].Vg }],
    });
  }

  Object.assign(PF, { drawVgLogChart });
})();
