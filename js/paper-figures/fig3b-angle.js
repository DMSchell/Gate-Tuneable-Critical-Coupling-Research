// js/paper-figures/fig3b-angle.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 3b — angle of incidence, s and p, fixed λ_on and re-tuned
  // ======================================================================
  async function runAngle(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const thMax = num('pf-angle-max', 12);
    const nA = Math.max(parseInt($('pf-angle-pts').value) || 25, 3);
    const vOn = vOnOf(t);
    const st = stackAt(t, vOn);
    report('Locating λ_on at normal incidence…'); await tick();
    const e0 = { ...e, theta: 0 };
    const lon = findPeak((w) => A1(st, w, e0, 0, e.pol).A[0], s.wlProbe, s.window).wl;

    const ths = linspace(0, thMax, nA);
    const out = { s: { fix: [], tun: [], wl: [] }, p: { fix: [], tun: [], wl: [] } };
    for (const pol of ['s', 'p']) {
      let guess = lon;
      for (let i = 0; i < nA; i++) {
        report(`${pol}-pol, θ = ${ths[i].toFixed(1)}° (${i + 1}/${nA})…`); await tick();
        const f = (w) => A1(st, w, e, ths[i], pol).A[0];
        out[pol].fix.push(f(lon));
        const pk = findPeak(f, guess, 6, 25);
        guess = pk.wl; out[pol].tun.push(pk.val); out[pol].wl.push(pk.wl);
      }
    }
    drawLineChart('pf-angle-chart', {
      H: 300,
      x: { min: 0, max: thMax, label: 'Angle of incidence (°)' },
      y: { min: 0, max: 1 },
      series: [
        { xs: ths, ys: out.s.fix, color: '--accent-t' },
        { xs: ths, ys: out.p.fix, color: '#1c2430', line: false, marker: 'circle-open' },
        { xs: ths, ys: out.s.tun, color: '--accent-a', dash: '4 3' },
        { xs: ths, ys: out.p.tun, color: '--accent-a', line: false, marker: 'square' },
      ],
    });

    const at = (pol, key, deg) => {
      const i = ths.findIndex((v) => Math.abs(v - deg) < 1e-9);
      if (i >= 0) return out[pol][key][i];
      const j = ths.findIndex((v) => v > deg);
      if (j <= 0) return NaN;
      const fr = (deg - ths[j - 1]) / (ths[j] - ths[j - 1]);
      return out[pol][key][j - 1] + fr * (out[pol][key][j] - out[pol][key][j - 1]);
    };
    let acc = 0;
    for (let i = 0; i < nA; i++) { if (out.s.fix[i] >= 0.97 && out.p.fix[i] >= 0.97) acc = ths[i]; else break; }
    const rows = [3, 5, 10].filter((d) => d <= thMax).map((d) =>
      `${d}°: s ${at('s', 'fix', d).toFixed(3)} / p ${at('p', 'fix', d).toFixed(3)} fixed, ` +
      `re-tuned s ${at('s', 'tun', d).toFixed(4)} / p ${at('p', 'tun', d).toFixed(4)}, ` +
      `shift ${(at('s', 'wl', d) - lon).toFixed(1)} nm`);
    $('pf-angle-readout').innerHTML =
      `λ_on = ${lon.toFixed(3)} nm, V_g = ${vOn} V<br>` + rows.join('<br>') +
      `<br>Fixed-λ A ≥ 0.97 (both pols) up to θ ≈ ${acc.toFixed(1)}° (grid)` +
      `<br>Re-tuned A stays ≥ ${Math.min(...out.s.tun, ...out.p.tun).toFixed(4)} over 0–${thMax}°`;
  }

  Object.assign(PF, { runAngle });
})();
