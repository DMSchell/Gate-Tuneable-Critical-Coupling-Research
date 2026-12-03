// js/app/diagram.js — part of the simulator app (see state.js for overview).

// ---- beam diagram (v4: pair-aware sheet labels) ----
//MARK: beam diagram

function drawDiagram() {
  const svg = document.getElementById('diagram');
  svg.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  const W = 720, H = 160;

  if (!result.wavelengths || result.layers.length === 0) {
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', W / 2); t.setAttribute('y', H / 2);
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', '#6b7280');
    t.textContent = 'Press Calculate to build the diagram';
    svg.appendChild(t);
    return;
  }

  const probeWl = parseFloat(document.getElementById('probe-slider').value);
  const idx = nearestIndex(result.wavelengths, probeWl);
  const Rh = result.R[idx], Th = result.T[idx], Ah = result.A[idx];

  const xStart = 140, xEnd = 580, yTop = 30, yH = 70;
  const layers = result.layers;

  const dielectrics = layers.filter((l) => l.type !== 'graphene');
  const thicknesses = dielectrics.map((l) => l.d);
  let totalD = thicknesses.reduce((a, b) => a + b, 0) || 1;
  const minFrac = 0.03;
  let fracs = thicknesses.map((d) => Math.max(d / totalD, minFrac));
  const fracSum = fracs.reduce((a, b) => a + b, 0) || 1;
  fracs = fracs.map((f) => f / fracSum);

  const nReals = [result.n_incident, ...dielectrics.map((l) => l.n), result.n_substrate];
  const nMin = Math.min(...nReals), nMax = Math.max(...nReals);
  const span = Math.max(nMax - nMin, 1e-6);
  function colorFor(n) {
    const t = (n - nMin) / span;
    const lo = [253, 219, 199], hi = [140, 60, 10];
    const c = lo.map((v, i) => Math.round(v + (hi[i] - v) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  const incidentRect = document.createElementNS(ns, 'rect');
  incidentRect.setAttribute('x', 0); incidentRect.setAttribute('y', yTop);
  incidentRect.setAttribute('width', xStart); incidentRect.setAttribute('height', yH);
  incidentRect.setAttribute('fill', '#eef0f3'); incidentRect.setAttribute('stroke', '#c7ccd3');
  svg.appendChild(incidentRect);

  const incidentLbl = document.createElementNS(ns, 'text');
  incidentLbl.setAttribute('x', xStart / 2); incidentLbl.setAttribute('y', yTop + yH / 2 + 4);
  incidentLbl.setAttribute('text-anchor', 'middle'); incidentLbl.setAttribute('font-size', '11'); incidentLbl.setAttribute('fill', '#3a3f47');
  incidentLbl.textContent = `n0=${result.n_incident.toFixed(2)}`;
  svg.appendChild(incidentLbl);

  const subRect = document.createElementNS(ns, 'rect');
  subRect.setAttribute('x', xEnd); subRect.setAttribute('y', yTop);
  subRect.setAttribute('width', W - xEnd); subRect.setAttribute('height', yH);
  subRect.setAttribute('fill', '#eef0f3'); subRect.setAttribute('stroke', '#c7ccd3');
  svg.appendChild(subRect);

  const subLbl = document.createElementNS(ns, 'text');
  subLbl.setAttribute('x', xEnd + (W - xEnd) / 2); subLbl.setAttribute('y', yTop + yH / 2 + 4);
  subLbl.setAttribute('text-anchor', 'middle'); subLbl.setAttribute('font-size', '11'); subLbl.setAttribute('fill', '#3a3f47');
  subLbl.textContent = `ns=${result.n_substrate.toFixed(2)}`;
  svg.appendChild(subLbl);

  let x = xStart;
  const stackWidth = xEnd - xStart;
  let di = 0, gi = 0;
  layers.forEach((layer) => {
    if (layer.type === 'graphene') {
      const gl = document.createElementNS(ns, 'line');
      gl.setAttribute('x1', x); gl.setAttribute('x2', x);
      gl.setAttribute('y1', yTop - 6); gl.setAttribute('y2', yTop + yH + 6);
      gl.setAttribute('stroke', '#111'); gl.setAttribute('stroke-width', '2.5');
      svg.appendChild(gl);
      const gt = document.createElementNS(ns, 'text');
      gt.setAttribute('x', x); gt.setAttribute('y', (gi++ % 2) ? yTop + yH + 18 : yTop - 10);  // v4: alternate above/below so labels don't collide
      gt.setAttribute('text-anchor', 'middle'); gt.setAttribute('font-size', '10'); gt.setAttribute('fill', '#111');
      gt.textContent = layer.pair ? `G${layer.role}[${layer.pair}]` : `G (${layer.Vg} V)`;
      svg.appendChild(gt);
      return;
    }
    const w = fracs[di++] * stackWidth;
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', x); rect.setAttribute('y', yTop);
    rect.setAttribute('width', w); rect.setAttribute('height', yH);
    rect.setAttribute('fill', colorFor(layer.n)); rect.setAttribute('stroke', '#8a5a2a'); rect.setAttribute('stroke-width', '0.5');
    svg.appendChild(rect);

    if (w > 18) {
      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', x + w / 2); lbl.setAttribute('y', yTop + yH / 2 + 4);
      lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '10'); lbl.setAttribute('fill', '#2c1c08');
      lbl.textContent = layer.n.toFixed(2);
      svg.appendChild(lbl);
    }
    x += w;
  });

  function arrow(x1, y1, x2, y2, color, opacity) {
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('opacity', opacity);

    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', x1); line.setAttribute('y1', y1);
    line.setAttribute('x2', x2); line.setAttribute('y2', y2);
    line.setAttribute('stroke', color); line.setAttribute('stroke-width', '3');
    g.appendChild(line);

    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 9;
    const p1x = x2 - headLen * Math.cos(angle - 0.4), p1y = y2 - headLen * Math.sin(angle - 0.4);
    const p2x = x2 - headLen * Math.cos(angle + 0.4), p2y = y2 - headLen * Math.sin(angle + 0.4);
    const head = document.createElementNS(ns, 'polygon');
    head.setAttribute('points', `${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`);
    head.setAttribute('fill', color);
    g.appendChild(head);

    svg.appendChild(g);
  }

  arrow(10, yTop + yH / 1.5, xStart - 8, yTop + yH / 1.5, '#1c2430', 1.0);
  arrow(xStart - 8, yTop + yH / 3, 10, yTop + yH / 3, '#c0392b', 0.15 + 0.85 * Rh);
  arrow(xEnd + 8, yTop + yH / 1.5, W - 10, yTop + yH / 1.5, '#2166ac', 0.15 + 0.85 * Th);

  const info = document.createElementNS(ns, 'text');
  info.setAttribute('x', W / 2); info.setAttribute('y', 10);
  info.setAttribute('text-anchor', 'middle'); info.setAttribute('font-size', '12'); info.setAttribute('font-weight', '600'); info.setAttribute('fill', '#1c2430');
  info.textContent = `λ = ${result.wavelengths[idx].toFixed(1)} nm    R = ${fmt(Rh, 4)}    T = ${fmt(Th, 4)}    A = ${fmt(Ah, 5)}`;
  svg.appendChild(info);
}
