// js/app/layers-ui.js — part of the simulator app (see state.js for overview).

// ---- layer list UI ----
//MARK: UI layer stuff

function renderLayers() {
  const container = document.getElementById('layers-container');
  container.innerHTML = '';

  layerState.forEach((layer, idx) => {
    const isG = layer.type === 'graphene';
    const row = document.createElement('div');
    row.className = 'layer-row';
    const typeSel = `
      <div><label>type</label>
        <select data-field="type" data-idx="${idx}">
          <option value="dielectric"${!isG ? ' selected' : ''}>diel.</option>
          <option value="graphene"${isG ? ' selected' : ''}>graph.</option>
        </select>
      </div>`;
    if (isG) {                                                                 // v4: pair-aware row
      const paired = !!layer.pair, isB = paired && layer.role === 'B';
      row.innerHTML = `
        <div class="layer-idx">${idx + 1}</div>
        ${typeSel}
        <div><label>pair</label><input type="text" value="${layer.pair || ''}" placeholder="—" data-field="pair" data-idx="${idx}" title="Sheets with the same pair id are gated against each other. Blank = legacy external gate."></div>
        <div><label>role</label>
          <select data-field="role" data-idx="${idx}"${paired ? '' : ' disabled'} title="A carries the pair's V_g; B is its counter-electrode">
            <option value="A"${layer.role !== 'B' ? ' selected' : ''}>A</option>
            <option value="B"${layer.role === 'B' ? ' selected' : ''}>B</option>
          </select>
        </div>
        <div><label>V_g (V)</label><input type="number" step="1" value="${isB ? '' : layer.Vg}" placeholder="${isB ? 'pair' : ''}" data-field="Vg" data-idx="${idx}"${isB ? ' disabled' : ''}></div>
        <div><label>n₀ (10¹²)</label><input type="number" step="0.1" value="${layer.n0 || 0}" data-field="n0" data-idx="${idx}"${paired ? '' : ' disabled'} title="Intrinsic doping, 1e12 cm⁻² (paired sheets)"></div>
        <button class="remove-btn" data-idx="${idx}" title="Remove layer" aria-label="Remove layer ${idx + 1}">×</button>
      `;
    } else {                                                                   // v4: + ε_DC
      row.innerHTML = `
        <div class="layer-idx">${idx + 1}</div>
        ${typeSel}
        <div><label>n</label><input type="number" step="0.01" value="${layer.n}" data-field="n" data-idx="${idx}"></div>
        <div><label>k (abs)</label><input type="number" step="0.001" value="${layer.k}" data-field="k" data-idx="${idx}"></div>
        <div><label>d (nm)</label><input type="number" step="any" value="${+Number(layer.d).toFixed(2)}" title="${layer.d} nm (stored at full precision; shown to 0.01 nm)" data-field="d" data-idx="${idx}"></div>
        <div><label>ε_DC</label><input type="number" step="0.1" value="${layer.epsDC > 0 ? layer.epsDC : ''}" placeholder="—" data-field="epsDC" data-idx="${idx}" title="Static permittivity. Required only between gate-pair sheets (SiO₂ = 3.9). Not n²."></div>
        <button class="remove-btn" data-idx="${idx}" title="Remove layer" aria-label="Remove layer ${idx + 1}">×</button>
      `;
    }
    container.appendChild(row);
  });

  container.querySelectorAll('input').forEach((inp) => {                     // v4: per-field parsing
    inp.addEventListener('change', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      const field = e.target.dataset.field;
      if (field === 'pair') {
        layerState[idx].pair = e.target.value.trim();
        renderLayers();                     // enables/disables role, n0, V_g
        return;
      }
      const x = parseFloat(e.target.value);
      if (field === 'epsDC') layerState[idx].epsDC = isFinite(x) && x > 0 ? x : null;
      else layerState[idx][field] = isFinite(x) ? x : 0;
      if (field === 'Vg') populateVgLayerSelect();
    });
  });

  container.querySelectorAll('select[data-field="type"]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      layerState[idx] = e.target.value === 'graphene' ? newGraphene() : newDielectric();
      renderLayers();
    });
  });

  container.querySelectorAll('select[data-field="role"]').forEach((sel) => {  // v4
    sel.addEventListener('change', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      layerState[idx].role = e.target.value;
      renderLayers();
    });
  });

  container.querySelectorAll('.remove-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      layerState.splice(idx, 1);
      renderLayers();
    });
  });

  document.getElementById('layer-count').textContent = `(${layerState.length})`;
  populateVgLayerSelect();
}

// ---- v4: sweep target = a gate pair, or a single legacy sheet ----------------

function sweepTargets() {
  const targets = [], seen = new Set();
  layerState.forEach((l, idx) => {
    if (l.type !== 'graphene') return;
    if (l.pair) {
      if (seen.has(l.pair)) return;
      seen.add(l.pair);
      const members = layerState.map((m, j) => (m.type === 'graphene' && m.pair === l.pair ? j + 1 : null)).filter(Boolean);
      const Vg = pairVoltagesFrom(layerState)[l.pair] ?? 0;
      targets.push({ value: `pair:${l.pair}`, label: `Pair "${l.pair}" — layers ${members.join(' & ')} (V_g=${Vg} V)` });
    } else {
      targets.push({ value: `sheet:${idx}`, label: `Layer ${idx + 1}, unpaired/legacy (V_g=${l.Vg} V)` });
    }
  });
  return targets;
}

function parseTarget(value) {
  if (!value) return null;
  const [kind, rest] = value.split(':');
  if (kind === 'pair') return { kind: 'pair', id: rest };
  if (kind === 'sheet') return { kind: 'sheet', idx: parseInt(rest) };
  return null;
}

function populateVgLayerSelect() {
  const sel = document.getElementById('vg-layer-select');
  if (!sel) return;
  const prevValue = sel.value;
  sel.innerHTML = '';
  const targets = sweepTargets();
  targets.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.value;
    opt.textContent = t.label;
    sel.appendChild(opt);
  });
  if (!targets.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'No graphene in the current stack';
    sel.appendChild(opt);
  } else if (targets.some((t) => t.value === prevValue)) {
    sel.value = prevValue;
  }
}

function addLayer() {
  const last = layerState[layerState.length - 1];
  if (!last || last.type === 'graphene') layerState.push(newDielectric());
  else layerState.push({ n: last.n, k: last.k, d: last.d, epsDC: last.epsDC ?? null });
  renderLayers();
  document.getElementById('layers-container').scrollTop = 1e6;
}

function resetToExample() {
  document.getElementById('n_incident').value = "1.0";
  document.getElementById('n_substrate').value = "1.5";
  document.getElementById('theta').value = "0";
  document.getElementById('pol').value = "s";
  document.getElementById('wl_min').value = "300";
  document.getElementById('wl_max').value = "900";
  document.getElementById('wl_pts').value = "400";
  layerState = defaultLayers();
  renderLayers();
  calculate();
}
