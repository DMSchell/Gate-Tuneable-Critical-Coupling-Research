// paper-figures.js  —  v1: the draft paper's figures, computed live
//
// Load AFTER app.js. Every calculation goes through the same stack conversion
// as the rest of the simulator (buildSolverInput) and the same solver
// (solveTMM). This file reads app.js state; it never writes layerState or any
// of the existing inputs, and it adds no colours or CSS of its own — charts
// reuse the existing chart geometry, grid/label greys and --accent-* colours.
//
//   Fig 1a  |E|²/|E0|² along the stack                         #pf-field-chart
//   Fig 1b  absorption spectra at several V_g                   #pf-spec-chart
//   Fig 2b  1−A, R, T vs V_g on a log axis (from the V_g sweep) #vg-log-chart
//   Fig 2c  δ/γe from linewidths and |A_TMM − A_CMT|            #pf-cmt-chart
//   Fig 3a  A(V_g) at fixed λ_on vs. resonance re-located       #pf-onoff-chart
//   Fig 3b  A vs angle of incidence, s and p                    #pf-angle-chart
//   Fig 3c  A vs defect-layer thickness error                   #pf-thick-chart
//   Fig 3d  tracked A(V_g) for residual doping                  #pf-dop-chart
//
// (Fig 1c is the main spectrum chart; Fig 2a is the existing V_g sweep chart.)
//
// Shared settings come from the V_g sweep card: the gate, V_g min/max and the
// probe λ / search window. "V_on" is the gate's V_g as set in the layer list
// (62.3 V in the paired preset); "λ_on" is the absorption peak at V_on.

// Shared helpers are published on window.PF for the per-figure files.
window.PF = window.PF || {};
(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const C_LIGHT = 2.99792458e8;
  const $ = (id) => document.getElementById(id);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const num = (id, dflt) => { const x = parseFloat($(id).value); return isFinite(x) ? x : dflt; };
  const optNum = (id) => { const s = $(id).value.trim(); const x = parseFloat(s); return s !== '' && isFinite(x) ? x : null; };

  // ---- shared state from app.js ---------------------------------------------

  function env() {
    return {
      n0: parseFloat($('n_incident').value) || 1.0,
      ns: parseFloat($('n_substrate').value) || 1.5,
      theta: parseFloat($('theta').value) || 0,
      pol: $('pol').value,
    };
  }

  function sweepSettings() {
    return {
      vgMin: parseFloat($('vg_min').value) || 0,
      vgMax: parseFloat($('vg_max').value) || 100,
      wlProbe: parseFloat($('vg_wl_probe').value) || 550,
      window: parseFloat($('vg_window').value) || 30,
    };
  }

  // the gate selected in the V_g sweep card; throws a readable message if unusable
  function currentTarget({ needPair = false } = {}) {
    const t = parseTarget($('vg-layer-select').value);
    if (!t) throw new Error('No graphene in the current stack — add one (or load the paired preset) first.');
    const blocking = graphenePlacementWarnings().filter((w) => /^Pair/.test(w));
    if (blocking.length) throw new Error('Fix the pair definition first: ' + blocking[0]);
    if (needPair && t.kind !== 'pair') throw new Error('This figure needs a gate pair (residual doping is set per paired sheet).');
    return t;
  }

  function vOnOf(t) {
    return t.kind === 'pair' ? (pairVoltagesFrom(layerState)[t.id] ?? 0) : (layerState[t.idx].Vg || 0);
  }

  const stackAt = (t, Vg) => buildSolverInput({ ...t, Vg });

  function A1(st, wl, e, theta = e.theta, pol = e.pol) {
    return solveTMM([wl], e.n0, e.ns, st.layers, theta, pol, st.gp);
  }

  // ---- peak / linewidth helpers ----------------------------------------------

  // coarse scan of f over guess ± win, then ternary refinement (refinePeak)
  function findPeak(f, guess, win, nCoarse = 61) {
    let best = guess, fBest = -Infinity;
    const step = (2 * win) / (nCoarse - 1);
    for (let i = 0; i < nCoarse; i++) {
      const w = guess - win + i * step, v = f(w);
      if (v > fBest) { fBest = v; best = w; }
    }
    const wl = refinePeak(f, best, 1.5 * step, 1e-5);
    return { wl, val: f(wl) };
  }

  // full width at half of fPk, by outward bracketing + bisection on each side
  function fwhm(f, wPk, fPk, step0) {
    const half = fPk / 2;
    const side = (dir) => {
      let a = wPk, b = wPk + dir * step0, k = 0;
      while (f(b) > half && k++ < 30) { a = b; b = wPk + dir * step0 * Math.pow(2, k); }
      for (let i = 0; i < 60 && Math.abs(b - a) > 1e-6; i++) {
        const m = 0.5 * (a + b);
        if (f(m) > half) a = m; else b = m;
      }
      return 0.5 * (a + b);
    };
    const lo = side(-1), hi = side(+1);
    return { lo, hi, width: hi - lo };
  }

  // golden-section maximum of g on [a, b]
  async function goldenMax(g, a, b, iters, onStep) {
    const r = (Math.sqrt(5) - 1) / 2;
    let c = b - r * (b - a), d = a + r * (b - a);
    let gc = g(c), gd = g(d);
    for (let i = 0; i < iters; i++) {
      if (gc > gd) { b = d; d = c; gd = gc; c = b - r * (b - a); gc = g(c); }
      else { a = c; c = d; gc = gd; d = a + r * (b - a); gd = g(d); }
      if (onStep) { onStep(i); await tick(); }
    }
    return gc > gd ? { x: c, val: gc } : { x: d, val: gd };
  }

  // resonance (absorption peak) at V_on — the "λ_on" every fixed-λ figure uses
  function lambdaOn(t, e, s) {
    const st = stackAt(t, vOnOf(t));
    return findPeak((w) => A1(st, w, e).A[0], s.wlProbe, s.window).wl;
  }

  // ---- chart drawing: same geometry and greys as drawChart / drawVgChart -----

  const css = () => getComputedStyle(document.documentElement);
  const color = (c) => (c && c.startsWith('--') ? css().getPropertyValue(c).trim() : c);
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const pow10Label = (k) => (k === 0 ? '1' : '10' + String(k).split('').map((ch) => SUP[ch]).join(''));

  function niceTicks(min, max, target = 5) {
    const raw = (max - min) / target;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9 * step; v += step) out.push(+v.toPrecision(12));
    let dec = 0;                                     // enough decimals for the step (2.5 → 1)
    while (dec < 6 && Math.abs(Math.round(step * 10 ** dec) - step * 10 ** dec) > 1e-6) dec++;
    return { ticks: out, fmt: (v) => v.toFixed(dec), step };
  }

  function el(svg, tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    svg.appendChild(n);
    return n;
  }

  // opts: { H, x:{min,max,label,ticks?,fmt?}, y:{min,max,log?,ticks?,fmt?},
  //         y2:{min,max,log?,color?}, series:[{xs,ys,color,width,dash,axis,marker,line}],
  //         vlines:[{x,label,dash,color}], hlines:[{y,axis,label,dash,color}],
  //         empty:'message', background:(svg, xScale, plot)=>void }
  function drawLineChart(svgId, opts) {
    const svg = $(svgId);
    svg.innerHTML = '';
    const W = 720, H = opts.H || 300, padL = 46, padR = opts.y2 ? 50 : 14, padT = 14, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    if (opts.empty) {
      el(svg, 'text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', fill: '#6b7280' }, opts.empty);
      return;
    }

    const X = opts.x;
    const xScale = (v) => padL + (v - X.min) / ((X.max - X.min) || 1) * plotW;
    const mkY = (ax) => (ax.log
      ? (v) => padT + (1 - (Math.log10(Math.min(Math.max(v, ax.min), ax.max)) - Math.log10(ax.min)) /
                          (Math.log10(ax.max) - Math.log10(ax.min))) * plotH
      : (v) => padT + (1 - (Math.min(Math.max(v, ax.min), ax.max) - ax.min) / ((ax.max - ax.min) || 1)) * plotH);
    const yScale = mkY(opts.y), y2Scale = opts.y2 ? mkY(opts.y2) : null;

    if (opts.background) opts.background(svg, xScale, { padL, padT, plotW, plotH, W, H, padB });

    // y grid + labels (left)
    const yt = axisTicks(opts.y);
    yt.ticks.forEach((v) => {
      const y = yScale(v);
      el(svg, 'line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: '#e5e8ec', 'stroke-width': '1' });
      el(svg, 'text', { x: padL - 8, y: y + 4, 'text-anchor': 'end', 'font-size': '11', fill: '#6b7280' }, yt.fmt(v));
    });
    // right axis labels (no extra grid)
    if (opts.y2) {
      const t2 = axisTicks(opts.y2);
      t2.ticks.forEach((v) => {
        el(svg, 'text', { x: W - padR + 8, y: y2Scale(v) + 4, 'text-anchor': 'start', 'font-size': '11',
                          fill: color(opts.y2.color) || '#6b7280' }, t2.fmt(v));
      });
    }
    // x labels
    const xt = X.ticks ? { ticks: X.ticks, fmt: X.fmt || ((v) => String(v)) } : niceTicks(X.min, X.max, 6);
    xt.ticks.forEach((v) => {
      el(svg, 'text', { x: xScale(v), y: H - padB + 18, 'text-anchor': 'middle', 'font-size': '11', fill: '#6b7280' }, xt.fmt(v));
    });
    el(svg, 'text', { x: W / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': '12', fill: '#6b7280' }, X.label);

    (opts.hlines || []).forEach((h) => {
      const y = (h.axis === 'y2' ? y2Scale : yScale)(h.y);
      el(svg, 'line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: color(h.color || '--accent-a'),
                        'stroke-width': '1', 'stroke-dasharray': h.dash || '4 3' });
      if (h.label) el(svg, 'text', { x: padL + 6, y: y - 5, 'font-size': '10', fill: '#6b7280' }, h.label);
    });
    (opts.vlines || []).forEach((v) => {
      const x = xScale(v.x);
      el(svg, 'line', { x1: x, x2: x, y1: padT, y2: H - padB, stroke: color(v.color || '#1c2430'),
                        'stroke-width': '1', 'stroke-dasharray': v.dash || '2 2' });
      if (v.label) el(svg, 'text', { x: x + 4, y: H - padB - 6, 'font-size': '10', fill: '#6b7280' }, v.label);
    });

    (opts.series || []).forEach((s) => {
      const ys = s.axis === 'y2' ? y2Scale : yScale;
      const stroke = color(s.color);
      if (s.line !== false) {
        let d = '';
        s.xs.forEach((xv, i) => {
          const yv = s.ys[i];
          if (!isFinite(yv)) return;
          d += (d ? 'L' : 'M') + xScale(xv).toFixed(2) + ',' + ys(yv).toFixed(2) + ' ';
        });
        const p = el(svg, 'path', { d, fill: 'none', stroke, 'stroke-width': String(s.width || 2) });
        if (s.dash) p.setAttribute('stroke-dasharray', s.dash);
      }
      if (s.marker) {
        s.xs.forEach((xv, i) => {
          const yv = s.ys[i];
          if (!isFinite(yv)) return;
          const cx = xScale(xv), cy = ys(yv);
          const open = s.marker.endsWith('-open');
          const fill = open ? '#ffffff' : stroke;
          if (s.marker.startsWith('square')) {
            el(svg, 'rect', { x: cx - 3, y: cy - 3, width: 6, height: 6, fill, stroke, 'stroke-width': '1.2' });
          } else {
            el(svg, 'circle', { cx, cy, r: 3, fill, stroke, 'stroke-width': '1.2' });
          }
        });
      }
    });
    return { xScale, yScale, y2Scale };
  }

  function axisTicks(ax) {
    if (ax.ticks) return { ticks: ax.ticks, fmt: ax.fmt || ((v) => String(v)) };
    if (ax.log) {
      const ticks = [];
      for (let k = Math.ceil(Math.log10(ax.min)); k <= Math.floor(Math.log10(ax.max)); k++) ticks.push(Math.pow(10, k));
      return { ticks, fmt: (v) => pow10Label(Math.round(Math.log10(v))) };
    }
    if (ax.min === 0 && ax.max === 1) return { ticks: [0, 0.2, 0.4, 0.6, 0.8, 1.0], fmt: (v) => v.toFixed(1) };
    return niceTicks(ax.min, ax.max, 5);
  }

  // legend in the existing .legend / .swatch markup
  function legendHTML(items) {
    return items.map((it) => {
      const c = it.color.startsWith('--') ? `var(${it.color})` : it.color;
      let sw;
      if (it.marker) {
        const sq = it.marker.startsWith('square'), open = it.marker.endsWith('-open');
        sw = `<span class="swatch" style="width:7px; height:7px; border:1.5px solid ${c}; background:${open ? 'transparent' : c};` +
             ` border-radius:${sq ? '1px' : '50%'}"></span>`;
      } else if (it.dash) {
        sw = `<span class="swatch" style="background:${c}; border-top:1px dashed ${c}; height:0"></span>`;
      } else {
        sw = `<span class="swatch" style="background:${c}"></span>`;
      }
      return `<span>${sw}${it.label}</span>`;
    }).join('');
  }

  const SERIES = [
    { color: '--accent-t' },
    { color: '--accent-r' },
    { color: '#1c2430' },
    { color: '--accent-a', dash: '4 3' },
  ];

  // run wrapper: button/status handling, errors shown in the status line
  function runner(btnId, statusId, fn) {
    $(btnId).addEventListener('click', async () => {
      const btn = $(btnId), status = $(statusId);
      btn.disabled = true;
      status.textContent = 'Running…';
      await tick();
      const t0 = performance.now();
      try {
        await fn((msg) => { status.textContent = msg; });
        status.textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(1)} s.`;
      } catch (err) {
        status.textContent = err.message;
        console.error(err);
      }
      btn.disabled = false;
    });
  }

  Object.assign(PF, { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner });
})();
