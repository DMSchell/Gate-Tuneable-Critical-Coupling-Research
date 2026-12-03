// js/app/presets.js — part of the simulator app (see state.js for overview).

// ---- presets ----
//MARK: presets

const setVal = (id, v) => { document.getElementById(id).value = String(v); };

function criticalMirror(nFront, nBack) {
  const lc = 3000;
  const dH = lc / (4 * N_HIGH), dL = lc / (4 * N_LOW);
  const mirror = (k) => Array.from({ length: k }, (_, i) =>
    i % 2 === 0 ? { n: N_HIGH, k: 0, d: dH, epsDC: null } : { n: N_LOW, k: 0, d: dL, epsDC: EPSDC_SIO2 });
  return { mirror, dL };
}


const PRESETS = [
  {
    id: 'main-paired',                                                         // v4
    name: 'Critical coupling — paired gate',
    description: '(HL)³H | L·G_A·L·G_B | H(LH)¹⁰ at 3 µm. G_A at the antinode, G_B at the back L/H node; the back L layer is the gate oxide. Critical coupling ≈ 62 V; sweep 0–180 V (3.5 MV/cm).',
    apply: () => {
      const { mirror, dL } = criticalMirror(7, 21);
      layerState = [
        ...mirror(7),
        { n: N_LOW, k: 0, d: dL, epsDC: EPSDC_SIO2 },
        { type: 'graphene', Vg: 62.3, pair: 'g', role: 'A', n0: 0 },
        { n: N_LOW, k: 0, d: dL, epsDC: EPSDC_SIO2 },
        { type: 'graphene', Vg: 0, pair: 'g', role: 'B', n0: 0 },
        ...mirror(21),
      ];
      setVal('n_incident', '1.0'); setVal('n_substrate', '1.5');
      setVal('gr_TK', '300'); setVal('theta', '0'); setVal('pol', 's');
      setVal('wl_min', '2000'); setVal('wl_max', '4500'); setVal('wl_pts', '5000');
      setVal('vg_wl_probe', '3001.73'); setVal('vg_min', '0'); setVal('vg_max', '180');
    },
  },
  {
    id: 'AtoT',
    name: 'Absorption/transmission switching mirror',
    description: 'Asymmetric TiO₂/SiO₂ Bragg cavity (8 front / 9 back periods, λc = 3 µm) ' +
               'with a graphene monolayer at the antinode of a half-wave low-index defect, ' +
               'flanked by added half-width SiO₂ spacers. Gated from V_g = 0 V (R≈0.011, ' +
               'T≈0.442, A≈0.547) to V_g = 100 V (R≈0.069, T≈0.867, A≈0.064), trading ' +
               'absorption for transmission. Not a clean flip — R never reaches 0 and T ' +
               'never drops below ≈0.44. See §5 and Figure 2.',
    apply: () => {
      const lc = 3000;
      const dH = lc / (4 * N_HIGH), dL = lc / (4 * N_LOW);
      const mirror = (nPeriods) => {
        const m = [];
        for (let i = 0; i < nPeriods; i++) m.push(i % 2 === 0 ? { n: N_HIGH, k: 0, d: dH } : { n: N_LOW, k: 0, d: dL });
        return m;
      };
      layerState = [
        ...mirror(7),
        { n: N_LOW, k: 0, d: dL, epsDC: EPSDC_SIO2 },
        { type: 'graphene', Vg: 62.3, pair: 'g', role: 'A', n0: 0 },
        { n: N_LOW, k: 0, d: dL, epsDC: EPSDC_SIO2 },
        { type: 'graphene', Vg: 0, pair: 'g', role: 'B', n0: 0 },
        ...mirror(10),
      ];
      setVal('n_incident', '1.0'); setVal('n_substrate', '1.5');
      setVal('gr_TK', '300'); setVal('theta', '0'); setVal('pol', 's');
      setVal('wl_min', '2000'); setVal('wl_max', '4500'); setVal('wl_pts', '5000');
      setVal('vg_wl_probe', '3001.73'); setVal('vg_min', '0'); setVal('vg_max', '180');
    },
  },
  {
    id: 'solo-10K',                                                            // v4: ids were duplicated
    name: 'Solo graphene, 10 K',
    description: 'Single sheet in vacuum (n = 1 on both sides) at 10 K, legacy gate. Raise V_g to Pauli-block.',
    apply: () => {
      layerState = [
        { n: 1.0, k: 0, d: 30, epsDC: null },
        { type: 'graphene', Vg: 25, pair: '', role: 'A', n0: 0 },
        { n: 1.0, k: 0, d: 30, epsDC: null },
      ];
      setVal('n_incident', '1.0'); setVal('n_substrate', '1.0');
      setVal('gr_TK', '10'); setVal('theta', '0');
      setVal('wl_min', '2000'); setVal('wl_max', '4500'); setVal('wl_pts', '500');
    },
  },
  {
    id: 'solo-300K',
    name: 'Solo graphene, room temperature',
    description: 'Single sheet in vacuum (n = 1 on both sides) at 300 K, legacy gate. Raise V_g to Pauli-block.',
    apply: () => {
      layerState = [
        { n: 1.0, k: 0, d: 30, epsDC: null },
        { type: 'graphene', Vg: 25, pair: '', role: 'A', n0: 0 },
        { n: 1.0, k: 0, d: 30, epsDC: null },
      ];
      setVal('n_incident', '1.0'); setVal('n_substrate', '1.0');
      setVal('gr_TK', '300'); setVal('theta', '0');
      setVal('wl_min', '2000'); setVal('wl_max', '4500'); setVal('wl_pts', '500');
    },
  },
];

function applyPreset(preset) {
  preset.apply();
  renderLayers();
  calculate();
  closePresetMenu();
}

function renderPresetMenu() {
  const menu = document.getElementById('preset-menu');
  menu.innerHTML = '';
  PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = 'preset-item';
    btn.type = 'button';
    btn.innerHTML = `<span class="preset-name">${p.name}</span><span class="preset-desc">${p.description}</span>`;
    btn.addEventListener('click', () => applyPreset(p));
    menu.appendChild(btn);
  });
}

function openPresetMenu() {
  const menu = document.getElementById('preset-menu');
  const btn = document.getElementById('preset-btn');
  menu.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  document.addEventListener('click', onDocClickForPresetMenu, true);
  document.addEventListener('keydown', onKeydownForPresetMenu, true);
}

function closePresetMenu() {
  const menu = document.getElementById('preset-menu');
  const btn = document.getElementById('preset-btn');
  menu.hidden = true;
  btn.setAttribute('aria-expanded', 'false');
  document.removeEventListener('click', onDocClickForPresetMenu, true);
  document.removeEventListener('keydown', onKeydownForPresetMenu, true);
}

function onDocClickForPresetMenu(e) {
  const dropdown = document.getElementById('preset-dropdown');
  if (!dropdown.contains(e.target)) closePresetMenu();
}

function onKeydownForPresetMenu(e) {
  if (e.key === 'Escape') closePresetMenu();
}

document.getElementById('preset-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = document.getElementById('preset-menu');
  if (menu.hidden) openPresetMenu(); else closePresetMenu();
});

renderPresetMenu();
