// js/app/spectrum-chart.js — part of the simulator app (see state.js for overview).

// ---- spectrum chart (unchanged) ----
//MARK: spectrum chart

function drawChart() {
  const svg = document.getElementById('chart');
  svg.innerHTML = '';
  const W = 720, H = 340, padL = 46, padR = 14, padT = 14, padB = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const ns = 'http://www.w3.org/2000/svg';

  if (!result.wavelengths) {
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', W / 2); t.setAttribute('y', H / 2);
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', '#6b7280');
    t.textContent = result.error ? 'Stack error — see readout' : 'Press Calculate to run the simulation';
    svg.appendChild(t);
    return;
  }

  const wl = result.wavelengths;
  const wlMin = wl[0], wlMax = wl[wl.length - 1];
  const xScale = (v) => padL + (v - wlMin) / (wlMax - wlMin) * plotW;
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

  for (let i = 0; i <= 4; i++) {
    const v = wlMin + (wlMax - wlMin) * i / 4;
    const x = xScale(v);
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', x); lbl.setAttribute('y', H - padB + 18);
    lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '11'); lbl.setAttribute('fill', '#6b7280');
    lbl.textContent = Math.round(v);
    svg.appendChild(lbl);
  }

  const xlabel = document.createElementNS(ns, 'text');
  xlabel.setAttribute('x', W / 2); xlabel.setAttribute('y', H - 4);
  xlabel.setAttribute('text-anchor', 'middle'); xlabel.setAttribute('font-size', '12'); xlabel.setAttribute('fill', '#6b7280');
  xlabel.textContent = 'Wavelength (nm)';
  svg.appendChild(xlabel);

  function pathFor(arr) {
    let d = '';
    for (let i = 0; i < wl.length; i++) {
      const x = xScale(wl[i]), y = yScale(Math.max(0, Math.min(1, arr[i])));
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ',' + y.toFixed(2) + ' ';
    }
    return d;
  }

  const css = getComputedStyle(document.documentElement);

  const pathA = document.createElementNS(ns, 'path');
  pathA.setAttribute('d', pathFor(result.A));
  pathA.setAttribute('fill', 'none'); pathA.setAttribute('stroke', css.getPropertyValue('--accent-a'));
  pathA.setAttribute('stroke-width', '1.5'); pathA.setAttribute('stroke-dasharray', '4 3');
  svg.appendChild(pathA);

  const pathT = document.createElementNS(ns, 'path');
  pathT.setAttribute('d', pathFor(result.T));
  pathT.setAttribute('fill', 'none'); pathT.setAttribute('stroke', css.getPropertyValue('--accent-t'));
  pathT.setAttribute('stroke-width', '2');
  svg.appendChild(pathT);

  const pathR = document.createElementNS(ns, 'path');
  pathR.setAttribute('d', pathFor(result.R));
  pathR.setAttribute('fill', 'none'); pathR.setAttribute('stroke', css.getPropertyValue('--accent-r'));
  pathR.setAttribute('stroke-width', '2');
  svg.appendChild(pathR);

  const probeWl = parseFloat(document.getElementById('probe-slider').value);
  const px = xScale(probeWl);
  const probeLine = document.createElementNS(ns, 'line');
  probeLine.setAttribute('x1', px); probeLine.setAttribute('x2', px);
  probeLine.setAttribute('y1', padT); probeLine.setAttribute('y2', H - padB);
  probeLine.setAttribute('stroke', '#1c2430'); probeLine.setAttribute('stroke-width', '1');
  probeLine.setAttribute('stroke-dasharray', '2 2');
  svg.appendChild(probeLine);
}

drawChart();
