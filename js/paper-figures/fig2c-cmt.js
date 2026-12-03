// js/paper-figures/fig2c-cmt.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 2c — coupled-mode check: δ/γe from linewidths, A_CMT = 4x/(1+x)²
  // ======================================================================
  async function runCMT(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const nV = Math.max(parseInt($('pf-cmt-pts').value) || 19, 3);

    // lossless cavity: every graphene sheet removed, transmission linewidth = 2γe
    report('Lossless cavity: locating the transmission peak…'); await tick();
    const st0 = stackAt(t, 0);
    const lossless = st0.layers.filter((l) => l.type !== 'graphene');
    const fT = (w) => solveTMM([w], e.n0, e.ns, lossless, e.theta, e.pol, st0.gp).T[0];
    const pk0 = findPeak(fT, s.wlProbe, s.window, 121);
    const fw0 = fwhm(fT, pk0.wl, pk0.val, 1);
    const rate = (fwNm, lam) => (Math.PI * C_LIGHT * fwNm * 1e-9) / Math.pow(lam * 1e-9, 2); // half-width in rad/s
    const gammaE = rate(fw0.width, pk0.wl);

    const vgs = linspace(s.vgMin, s.vgMax, nV);
    const xr = [], dA = [], rows = [];
    let guess = s.wlProbe, first = true;
    for (let i = 0; i < nV; i++) {
      report(`Linewidth at V_g = ${vgs[i].toFixed(1)} V (${i + 1}/${nV})…`); await tick();
      const st = stackAt(t, vgs[i]);
      const f = (w) => A1(st, w, e).A[0];
      const pk = first ? findPeak(f, guess, s.window, 121) : findPeak(f, guess, 6, 25);
      first = false; guess = pk.wl;
      const fw = fwhm(f, pk.wl, pk.val, 1);
      const x = (rate(fw.width, pk.wl) - gammaE) / gammaE;
      const Acmt = (4 * x) / Math.pow(1 + x, 2);
      xr.push(x); dA.push(Math.abs(pk.val - Acmt));
      rows.push({ Vg: vgs[i], x, A: pk.val, Acmt, wl: pk.wl, fw: fw.width });
    }

    // where δ = γe (linear interpolation between grid points)
    let vCross = null;
    for (let i = 1; i < nV; i++) {
      if ((xr[i - 1] - 1) * (xr[i] - 1) <= 0 && xr[i] !== xr[i - 1]) {
        vCross = vgs[i - 1] + (1 - xr[i - 1]) * (vgs[i] - vgs[i - 1]) / (xr[i] - xr[i - 1]);
        break;
      }
    }

    const yMax = Math.max(1.2, Math.ceil(Math.max(...xr) * 5 + 0.5) / 5);
    const pos = dA.filter((v) => v > 0);
    const k1 = Math.floor(Math.log10(Math.min(...pos))), k2 = Math.ceil(Math.log10(Math.max(...pos)));
    drawLineChart('pf-cmt-chart', {
      H: 300,
      x: { min: s.vgMin, max: s.vgMax, label: 'V_g (V)' },
      y: { min: 0, max: yMax },
      y2: { min: Math.pow(10, Math.min(k1, k2 - 1)), max: Math.pow(10, k2), log: true, color: '--accent-t' },
      series: [
        { xs: vgs, ys: xr, color: '#1c2430', marker: 'circle' },
        { xs: vgs, ys: dA, color: '--accent-t', axis: 'y2', line: false, marker: 'square-open' },
      ],
      hlines: [{ y: 1, label: 'δ = γe' }],
      vlines: vCross != null ? [{ x: vCross }] : [],
    });

    const near = rows.reduce((b, r) => (Math.abs(r.x - 1) < Math.abs(b.x - 1) ? r : b), rows[0]);
    const maxBelow = (V) => Math.max(...rows.filter((r) => r.Vg <= V + 1e-9).map((r) => Math.abs(r.A - r.Acmt)));
    let html =
      `Lossless cavity (all graphene removed): T peak at λ = ${pk0.wl.toFixed(2)} nm, FWHM = ${fw0.width.toFixed(3)} nm, ` +
      `Q_e = ${(pk0.wl / fw0.width).toFixed(0)}, γ_e = ${(gammaE / 1e12).toFixed(4)}×10¹² s⁻¹<br>` +
      `δ/γe: ${xr[0].toFixed(3)} at ${vgs[0].toFixed(1)} V → ${xr[nV - 1].toFixed(3)} at ${vgs[nV - 1].toFixed(1)} V` +
      (vCross != null ? `; crosses 1 at V_g ≈ ${vCross.toFixed(1)} V (interpolated)` : '; never crosses 1 in this range') + '<br>' +
      `Nearest grid point to δ = γe: V_g = ${near.Vg.toFixed(1)} V, A_TMM = ${near.A.toFixed(5)}, A_CMT = ${near.Acmt.toFixed(5)}<br>` +
      `max |A_TMM − A_CMT| = ${Math.max(...dA).toExponential(2)} over the sweep`;
    if (vCross != null) html += `; ${maxBelow(Math.min(s.vgMax, 1.5 * vCross)).toExponential(2)} for V_g ≤ ${Math.min(s.vgMax, 1.5 * vCross).toFixed(0)} V`;
    html += `<br><span class="hint">A_CMT = 4x/(1+x)², x = δ/γe, both rates from linewidths — no fitting. The back-port factor (1 − u) is not applied.</span>`;
    $('pf-cmt-readout').innerHTML = html;
  }

  Object.assign(PF, { runCMT });
})();
