// js/paper-figures/fig3a-on-off.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 3a — fixed wavelength vs. resonance re-located at each bias
  // ======================================================================
  async function runOnOff(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const nV = Math.max(parseInt($('pf-onoff-pts').value) || 37, 3);
    const vOn = vOnOf(t);
    report('Locating λ_on…'); await tick();
    const lon = optNum('pf-onoff-wl') ?? lambdaOn(t, e, s);

    const vgs = linspace(s.vgMin, s.vgMax, nV);
    const Af = [], At = [];
    let guess = lon;
    for (let i = 0; i < nV; i++) {
      report(`V_g = ${vgs[i].toFixed(1)} V (${i + 1}/${nV})…`); await tick();
      const st = stackAt(t, vgs[i]);
      const f = (w) => A1(st, w, e).A[0];
      Af.push(f(lon));
      const pk = i === 0 ? findPeak(f, lon, s.window, 121) : findPeak(f, guess, 6, 25);
      guess = pk.wl; At.push(pk.val);
    }
    const stOn = stackAt(t, vOn);
    const aOn = A1(stOn, lon, e).A[0];
    const last = nV - 1;

    drawLineChart('pf-onoff-chart', {
      H: 300,
      x: { min: s.vgMin, max: s.vgMax, label: 'V_g (V)' },
      y: { min: 0, max: 1 },
      series: [
        { xs: vgs, ys: Af, color: '--accent-t' },
        { xs: vgs, ys: At, color: '--accent-a', dash: '4 3' },
        { xs: [vgs[last]], ys: [Af[last]], color: '--accent-t', line: false, marker: 'circle' },
        { xs: [vgs[last]], ys: [At[last]], color: '--accent-a', line: false, marker: 'circle' },
      ],
      vlines: [{ x: vOn, label: `V_on = ${vOn} V` }],
    });

    $('pf-onoff-readout').innerHTML =
      `λ_on = ${lon.toFixed(3)} nm (resonance at V_on = ${vOn} V); A(V_on, λ_on) = ${aOn.toFixed(4)}<br>` +
      `Fixed λ: A = ${Af[0].toFixed(3)} at ${vgs[0].toFixed(1)} V, ${aOn.toFixed(4)} at ${vOn} V, ${Af[last].toFixed(3)} at ${vgs[last].toFixed(1)} V → ` +
      `contrast ${(aOn / Af[last]).toFixed(2)}×, modulation depth ${(100 * (1 - Af[last] / aOn)).toFixed(1)}%, swing ${(vgs[last] - vOn).toFixed(1)} V<br>` +
      `Re-located: A = ${At[last].toFixed(3)} at ${vgs[last].toFixed(1)} V → contrast ${(aOn / At[last]).toFixed(2)}×<br>` +
      `Contrast from ${vgs[0].toFixed(1)} V at fixed λ: ${(Af[0] / Af[last]).toFixed(2)}×`;
  }

  Object.assign(PF, { runOnOff });
})();
