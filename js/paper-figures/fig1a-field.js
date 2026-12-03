// js/paper-figures/fig1a-field.js — loaded after core.js; see core.js header.

(() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;

  // ======================================================================
  // Fig 1a — field profile
  // ======================================================================
  // Backward recursion through the same interface/propagation matrices as
  // solveTMM (s-pol). With P = diag(e^{-iφ}, e^{+iφ}) mapping end-of-layer to
  // start-of-layer amplitudes, E(x) = v e^{+ik_z x} + w e^{-ik_z x} inside a
  // layer, x measured from its front face. Incident amplitude = 1.
  function fieldProfile(layers, gpIn, e, wl, nPts) {
    const pol = 's';
    const gp = Object.assign({}, GRAPHENE_DEFAULTS, gpIn || {});
    const T_eV = KB_EV * gp.T_K;
    const doping = resolveGrapheneDoping(layers, gp, gp.pairVoltages || {});

    const media = [], ifaceSheets = [], sheetMeta = [];
    let pending = null, gk = 0;
    layers.forEach((L) => {
      if (L.type === 'graphene') {
        const dop = doping[gk++];
        const { Gamma_eV } = grapheneScattering(dop.mu_eV, T_eV, gp);
        const sig = grapheneSigma(EV_NM / wl, dop.mu_eV, T_eV, Gamma_eV);
        const meta = { pair: L.pair || '', role: L.role || 'A', Vg: dop.Vg, sigma: sig };
        sheetMeta.push(meta);
        pending = pending ? pending.concat([meta]) : [meta];
      } else {
        ifaceSheets.push(pending);
        pending = null;
        media.push(L);
      }
    });
    ifaceSheets.push(pending);

    const theta0 = (e.theta * Math.PI) / 180;
    const nFull = [{ re: e.n0, im: 0 }, ...media.map((l) => l.n), { re: e.ns, im: 0 }];
    const cosL = nFull.map((n) => cosThetaInLayer(e.n0, theta0, n));
    const k0 = (2 * Math.PI) / wl;
    const kz = nFull.map((n, j) => cScaleR(cMul(n, cosL[j]), k0));        // nm⁻¹
    const nIf = nFull.length - 1;

    const Dm = [];
    for (let i = 0; i < nIf; i++) {
      const sh = ifaceSheets[i];
      if (sh && sh.length) {
        let sig = { re: 0, im: 0 };
        sh.forEach((m) => { sig = cAdd(sig, m.sigma); });
        Dm.push(grapheneInterfaceMatrix(nFull[i], nFull[i + 1], cosL[i], cosL[i + 1], pol, sig));
      } else {
        const [r, t] = fresnelRT(nFull[i], nFull[i + 1], cosL[i], cosL[i + 1], pol);
        Dm.push([[cDiv({ re: 1, im: 0 }, t), cDiv(r, t)], [cDiv(r, t), cDiv({ re: 1, im: 0 }, t)]]);
      }
    }
    const Pm = (j) => {                                   // propagation matrix of medium j (1..N)
      const ph = cScaleR(kz[j], media[j - 1].d);
      return [[cExp({ re: ph.im, im: -ph.re }), { re: 0, im: 0 }], [{ re: 0, im: 0 }, cExp({ re: -ph.im, im: ph.re })]];
    };
    const mv = (M, v) => [cAdd(cMul(M[0][0], v[0]), cMul(M[0][1], v[1])), cAdd(cMul(M[1][0], v[0]), cMul(M[1][1], v[1]))];

    // forward product for r, t
    let M = [[{ re: 1, im: 0 }, { re: 0, im: 0 }], [{ re: 0, im: 0 }, { re: 1, im: 0 }]];
    for (let i = 0; i < nIf; i++) { M = matMul2(M, Dm[i]); if (i < nIf - 1) M = matMul2(M, Pm(i + 1)); }
    const r = cDiv(M[1][0], M[0][0]), t = cDiv({ re: 1, im: 0 }, M[0][0]);

    // backward: start-of-layer amplitudes for media 1..N
    const start = new Array(nFull.length);
    let v = [t, { re: 0, im: 0 }];
    start[nFull.length - 1] = v;
    for (let i = nIf - 1; i >= 0; i--) {
      v = mv(Dm[i], v);                                   // end of medium i
      if (i >= 1) { v = mv(Pm(i), v); start[i] = v; }      // start of medium i
    }

    // geometry (nm): interface i sits at z_i; medium j spans [z_{j-1}, z_j]
    const z = [0];
    media.forEach((l) => z.push(z[z.length - 1] + l.d));
    const total = z[z.length - 1] || 1;
    const margin = Math.max(0.08 * total, 200);

    const Eat = (j, x) => {                               // field in medium j at depth x from its front
      const a = start[j];
      const ex = cExp({ re: -kz[j].im * x, im: kz[j].re * x });
      const emx = cExp({ re: kz[j].im * x, im: -kz[j].re * x });
      return cAbs2(cAdd(cMul(a[0], ex), cMul(a[1], emx)));
    };
    const Einc = (x) => {                                 // x ≤ 0 in the incident medium
      const ex = cExp({ re: -kz[0].im * x, im: kz[0].re * x });
      const emx = cExp({ re: kz[0].im * x, im: -kz[0].re * x });
      return cAbs2(cAdd(ex, cMul(r, emx)));
    };

    const xs = [], ys = [];
    const push = (zz, val) => { xs.push(zz / 1000); ys.push(val); };
    const nTot = nPts || 2000;
    const per = (len) => Math.max(6, Math.ceil(nTot * len / (total + 2 * margin)));
    for (let k = 0, n = per(margin); k <= n; k++) { const x = -margin + (margin * k) / n; push(x, Einc(x)); }
    for (let j = 1; j <= media.length; j++) {
      const d = media[j - 1].d, n = per(d);
      for (let k = 0; k <= n; k++) { const x = (d * k) / n; push(z[j - 1] + x, Eat(j, x)); }
    }
    for (let k = 0, n = per(margin); k <= n; k++) { const x = (margin * k) / n; push(total + x, Eat(nFull.length - 1, x)); }

    // |E|² at each sheet (E is continuous across the sheet)
    const sheets = [];
    ifaceSheets.forEach((sh, i) => {
      if (!sh) return;
      const val = i === 0 ? Einc(0) : Eat(i, media[i - 1].d);
      sh.forEach((m) => sheets.push({ ...m, z_nm: z[i], E2: val }));
    });
    const R = cAbs2(r);
    const Tt = ((e.ns * cosL[nFull.length - 1].re) / (e.n0 * cosL[0].re)) * cAbs2(t);
    return { xs, ys, sheets, z, media, total, margin, R, T: Tt, nFull };
  }

  async function runField(report) {
    const t = currentTarget();
    const e = env(), s = sweepSettings();
    const Vg = optNum('pf-field-vg') ?? vOnOf(t);
    const st = stackAt(t, Vg);
    let wl = optNum('pf-field-wl');
    if (wl == null) {
      report('Locating the resonance…'); await tick();
      wl = findPeak((w) => A1(st, w, e, e.theta, 's').A[0], s.wlProbe, s.window).wl;
    }
    const prof = fieldProfile(st.layers, st.gp, e, wl, 2400);
    const yMax = Math.max(...prof.ys);
    const yStep = niceTicks(0, yMax, 5).step;
    const yTop = Math.ceil((yMax * 1.02) / yStep) * yStep;        // top of the axis on a tick

    // dielectric shading in the beam-diagram palette
    const nReals = [e.n0, ...prof.media.map((l) => l.n.re), e.ns];
    const nMin = Math.min(...nReals), span = Math.max(Math.max(...nReals) - nMin, 1e-6);
    const shade = (n) => {
      const f = (n - nMin) / span, lo = [253, 219, 199], hi = [140, 60, 10];
      const c = lo.map((v, i) => Math.round(v + (hi[i] - v) * f));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    };

    drawLineChart('pf-field-chart', {
      H: 300,
      x: { min: -prof.margin / 1000, max: (prof.total + prof.margin) / 1000, label: 'Position along the stack (µm)' },
      y: { min: 0, max: yTop },
      series: [{ xs: prof.xs, ys: prof.ys, color: '#1c2430', width: 1.5 }],
      background: (svg, xs, g) => {
        prof.media.forEach((l, j) => {
          const x1 = xs(prof.z[j] / 1000), x2 = xs(prof.z[j + 1] / 1000);
          el(svg, 'rect', { x: x1, y: g.padT, width: Math.max(x2 - x1, 0.5), height: g.plotH,
                            fill: shade(l.n.re), opacity: '0.3' });
        });
        el(svg, 'text', { x: xs(-prof.margin / 2000), y: g.padT + g.plotH - 6, 'text-anchor': 'middle',
                          'font-size': '10', fill: '#3a3f47' }, `n0=${e.n0.toFixed(2)}`);
        el(svg, 'text', { x: xs((prof.total + prof.margin / 2) / 1000), y: g.padT + g.plotH - 6, 'text-anchor': 'middle',
                          'font-size': '10', fill: '#3a3f47' }, `ns=${e.ns.toFixed(2)}`);
        prof.sheets.forEach((sh, k) => {
          const x = xs(sh.z_nm / 1000);
          el(svg, 'line', { x1: x, x2: x, y1: g.padT, y2: g.padT + g.plotH, stroke: '#111', 'stroke-width': '1.5',
                            'stroke-dasharray': sh.role === 'B' ? '4 3' : '' });
          el(svg, 'text', { x: x + (k % 2 ? 5 : -5), y: g.padT + 10, 'text-anchor': k % 2 ? 'start' : 'end',
                            'font-size': '10', fill: '#111' }, sh.pair ? `G${sh.role}[${sh.pair}]` : `G (${sh.Vg} V)`);
        });
      },
    });

    let html = `λ = ${wl.toFixed(3)} nm, V_g = ${Vg} V, s-pol, θ = ${e.theta}° &nbsp; R = ${prof.R.toExponential(2)} &nbsp; T = ${prof.T.toExponential(2)}<br>` +
               `Peak |E|²/|E0|² in the stack = ${yMax.toFixed(1)}`;
    prof.sheets.forEach((sh) => {
      html += `<br>${sh.pair ? `G${sh.role}[${sh.pair}]` : `G (${sh.Vg} V)`} at z = ${(sh.z_nm / 1000).toFixed(3)} µm: ` +
              `|E|²/|E0|² = ${sh.E2 < 1e-2 ? sh.E2.toExponential(2) : sh.E2.toFixed(2)}`;
    });
    if (prof.sheets.length === 2) {
      html += `<br>|E_2|²/|E_1|² = ${(prof.sheets[1].E2 / prof.sheets[0].E2).toExponential(2)}`;
    }
    $('pf-field-readout').innerHTML = html;
  }

  Object.assign(PF, { fieldProfile, runField });
})();
