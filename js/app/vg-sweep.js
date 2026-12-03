// js/app/vg-sweep.js — part of the simulator app (see state.js for overview).

// ---- v4: V_g sweep on a pair or a single legacy sheet ------------------------
// Every other layer, other pairs' voltages and global parameters are held as
// configured. The stack conversion is buildSolverInput(), same as calculate().

//MARK: Vg sweep

let vgSweepData = [];
let vgSweepTarget = null;

function runLayerVgSweep() {
  const sel = document.getElementById('vg-layer-select');
  const target = parseTarget(sel.value);
  const statusEl = document.getElementById('vg-status');
  const runBtn = document.getElementById('vg-run-btn');

  if (!target) {
    statusEl.textContent = 'No graphene in the current stack — add one first.';
    return;
  }
  const blocking = graphenePlacementWarnings().filter((w) => /^Pair/.test(w));
  if (blocking.length) {
    statusEl.textContent = 'Fix the pair definition first: ' + blocking[0];
    return;
  }

  const n_incident = parseFloat(document.getElementById('n_incident').value) || 1.0;
  const n_substrate = parseFloat(document.getElementById('n_substrate').value) || 1.5;
  const theta = parseFloat(document.getElementById('theta').value) || 0;
  const pol = document.getElementById('pol').value;

  const wlProbe = parseFloat(document.getElementById('vg_wl_probe').value) || 550;
  const vgMin = parseFloat(document.getElementById('vg_min').value) || 0;
  const vgMax = parseFloat(document.getElementById('vg_max').value) || 100;
  const nPtsSweep = Math.max(parseInt(document.getElementById('vg_pts').value) || 50, 2);
  const relocate = document.getElementById('vg_relocate').value === 'yes';
  const windowNm = parseFloat(document.getElementById('vg_window').value) || 30;

  // which sheet's μ to report: the pair's A sheet, or the legacy sheet itself
  const reportLayerIdx = target.kind === 'pair'
    ? layerState.findIndex((l) => l.type === 'graphene' && l.pair === target.id && l.role !== 'B')
    : target.idx;
  const reportK = grapheneOrdinal(reportLayerIdx);

  runBtn.disabled = true;
  statusEl.textContent = 'Running…';
  vgSweepData = [];
  vgSweepTarget = target;
  let lastGuess = wlProbe;

  setTimeout(() => {
    try {
      for (let i = 0; i < nPtsSweep; i++) {
        const Vg = vgMin + (vgMax - vgMin) * i / (nPtsSweep - 1);
        const { layers, gp } = buildSolverInput({ ...target, Vg });

        let point, info;
        if (relocate) {
          const wl = linspace(lastGuess - windowNm, lastGuess + windowNm, 121);
          const r = solveTMM(wl, n_incident, n_substrate, layers, theta, pol, gp);
          let best = 0;
          for (let k = 1; k < r.A.length; k++) if (r.A[k] > r.A[best]) best = k;
          point = { wl: wl[best], R: r.R[best], T: r.T[best], A: r.A[best] };
          info = r.graphene[reportK];
          lastGuess = point.wl;
        } else {
          const r = solveTMM([wlProbe], n_incident, n_substrate, layers, theta, pol, gp);
          point = { wl: wlProbe, R: r.R[0], T: r.T[0], A: r.A[0] };
          info = r.graphene[reportK];
        }
        vgSweepData.push({ Vg, wl: point.wl, R: point.R, T: point.T, A: point.A,
                           mu_eV: info.mu_eV, Eox: info.E_oxide_MVcm ?? null });
      }
      const what = target.kind === 'pair' ? `pair "${target.id}"` : `layer ${target.idx + 1} (legacy)`;
      statusEl.textContent = `Done — ${nPtsSweep} points, V_g ${vgMin}–${vgMax} V, sweeping ${what}.`;
    } catch (err) {
      statusEl.textContent = `Sweep failed: ${err.message}`;
      vgSweepData = [];
    }
    runBtn.disabled = false;

    const slider = document.getElementById('vg-probe-slider');
    slider.min = 0; slider.max = Math.max(vgSweepData.length - 1, 0); slider.value = 0;
    slider.disabled = !vgSweepData.length;

    drawVgChart();
    updateVgReadout(0);
  }, 20);
}

function drawVgChart() {
  const svg = document.getElementById('vg-chart');
  svg.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  const W = 720, H = 300, padL = 46, padR = 14, padT = 14, padB = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  if (!vgSweepData.length) {
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', W / 2); t.setAttribute('y', H / 2);
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', '#6b7280');
    t.textContent = 'Run a V_g sweep to see R/T/A';
    svg.appendChild(t);
    return;
  }

  const vgs = vgSweepData.map((p) => p.Vg);
  const vgMin = vgs[0], vgMax = vgs[vgs.length - 1];
  const xScale = (v) => padL + (v - vgMin) / ((vgMax - vgMin) || 1) * plotW;
  const yScale = (v) => padT + (1 - v) * plotH;

  for (let f = 0; f <= 1.0001; f += 0.2) {
    const y = yScale(f);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', padL); line.setAttribute('x2', W - padR);
    line.setAttribute('y1', y); line.setAttribute('y2', y);
    line.setAttribute('stroke', '#e5e8ec'); line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', padL - 8); lbl.setAttribute('y', y + 4);
    lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('font-size', '11'); lbl.setAttribute('fill', '#6b7280');
    lbl.textContent = f.toFixed(1);
    svg.appendChild(lbl);
  }
  for (let i = 0; i <= 5; i++) {
    const v = vgMin + (vgMax - vgMin) * i / 5;
    const x = xScale(v);
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', x); lbl.setAttribute('y', H - padB + 18);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '11'); lbl.setAttribute('fill', '#6b7280');
    lbl.textContent = v.toFixed(1);
    svg.appendChild(lbl);
  }
  const xlabel = document.createElementNS(ns, 'text');
  xlabel.setAttribute('x', W / 2); xlabel.setAttribute('y', H - 4);
  xlabel.setAttribute('text-anchor', 'middle'); xlabel.setAttribute('font-size', '12'); xlabel.setAttribute('fill', '#6b7280');
  xlabel.textContent = 'V_g (V)';
  svg.appendChild(xlabel);

  function pathFor(key) {
    let d = '';
    vgSweepData.forEach((p, i) => {
      const x = xScale(p.Vg), y = yScale(Math.max(0, Math.min(1, p[key])));
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ',' + y.toFixed(2) + ' ';
    });
    return d;
  }

  const css = getComputedStyle(document.documentElement);

  const pathA = document.createElementNS(ns, 'path');
  pathA.setAttribute('d', pathFor('A'));
  pathA.setAttribute('fill', 'none'); pathA.setAttribute('stroke', css.getPropertyValue('--accent-a'));
  pathA.setAttribute('stroke-width', '2'); pathA.setAttribute('stroke-dasharray', '4 3');
  svg.appendChild(pathA);

  const pathT = document.createElementNS(ns, 'path');
  pathT.setAttribute('d', pathFor('T'));
  pathT.setAttribute('fill', 'none'); pathT.setAttribute('stroke', css.getPropertyValue('--accent-t'));
  pathT.setAttribute('stroke-width', '2');
  svg.appendChild(pathT);

  const pathR = document.createElementNS(ns, 'path');
  pathR.setAttribute('d', pathFor('R'));
  pathR.setAttribute('fill', 'none'); pathR.setAttribute('stroke', css.getPropertyValue('--accent-r'));
  pathR.setAttribute('stroke-width', '2');
  svg.appendChild(pathR);

  const idx = parseInt(document.getElementById('vg-probe-slider').value) || 0;
  const px = xScale(vgSweepData[Math.min(idx, vgSweepData.length - 1)].Vg);
  const probeLine = document.createElementNS(ns, 'line');
  probeLine.setAttribute('x1', px); probeLine.setAttribute('x2', px);
  probeLine.setAttribute('y1', padT); probeLine.setAttribute('y2', H - padB);
  probeLine.setAttribute('stroke', '#1c2430'); probeLine.setAttribute('stroke-width', '1');
  probeLine.setAttribute('stroke-dasharray', '2 2');
  svg.appendChild(probeLine);
}

// ---- number formatting: significant figures, auto-switching to scientific ----
// Small R (~1e-6 near critical coupling) vanishes under toFixed(4); sig-figs keep it.
// Integration error in the conductivity is ~1e-11 absolute (checked by refining the
// Simpson grid 16x), so ~8 sig figs on A and ~6 on R, T is as far as is meaningful.
function fmt(x, sig = 6) {
  if (!isFinite(x)) return String(x);
  if (x === 0) return '0';
  const a = Math.abs(x);
  return (a < 1e-3 || a >= 1e5) ? x.toExponential(sig - 1) : Number(x.toPrecision(sig)).toString();
}

// v4: oxide field shown for pairs
const fieldTxt = (p) => (p.Eox != null ? `, E_ox=${p.Eox.toFixed(2)} MV/cm` : '');

function updateVgReadout(idx) {
  if (!vgSweepData.length) return;
  const p = vgSweepData[idx];
  document.getElementById('vg-probe-value').textContent =
    `V_g=${p.Vg.toFixed(3)} V${fieldTxt(p)}, λ=${p.wl.toFixed(2)} nm, R=${fmt(p.R)} T=${fmt(p.T)} A=${fmt(p.A, 8)} (1−A=${fmt(1 - p.A)})`;

  let maxIdx = 0, minIdx = 0;
  for (let i = 1; i < vgSweepData.length; i++) {
    if (vgSweepData[i].A > vgSweepData[maxIdx].A) maxIdx = i;
    if (vgSweepData[i].A < vgSweepData[minIdx].A) minIdx = i;
  }
  const on = vgSweepData[maxIdx], off = vgSweepData[minIdx];
  const contrast = on.A / Math.max(off.A, 1e-9);
  const depth = 1 - off.A / Math.max(on.A, 1e-12);

  const html =
    `Peak A = ${fmt(on.A, 8)} (R=${fmt(on.R)}, T=${fmt(on.T)}) at V_g=${on.Vg.toFixed(3)} V (E_F=${fmt(on.mu_eV)} eV${fieldTxt(on)}, λ=${on.wl.toFixed(1)} nm)<br>` +
    `Min A &nbsp;= ${fmt(off.A, 8)} at V_g=${off.Vg.toFixed(3)} V (E_F=${fmt(off.mu_eV)} eV${fieldTxt(off)}, λ=${off.wl.toFixed(1)} nm)<br>` +
    `On/off contrast: ${contrast.toFixed(2)}× &nbsp; modulation depth: ${(100 * depth).toFixed(1)}% &nbsp; swing: ${Math.abs(off.Vg - on.Vg).toFixed(1)} V` +
    `<br><span class="hint">Peak/min are grid points — refine with more points near them before quoting.</span>`;
  document.getElementById('vg-readout').innerHTML = html;
}
