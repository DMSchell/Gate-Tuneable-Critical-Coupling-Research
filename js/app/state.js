// app.js  —  v4: graphene/oxide/graphene gate pairs
//
// What changed from v3 (search "v4" for every edit):
//   * dielectric layers carry an optional static permittivity epsDC (needed for
//     any layer that sits between a gate pair; SiO2 = 3.9). It is NOT n².
//   * graphene layers carry pair / role / n0. Sheets sharing a pair id are gated
//     against each other; the pair's V_g lives on its role-A sheet. Sheets with
//     no pair id use the legacy external-plate model (sidebar t_ox, V_Dirac).
//   * ONE conversion, buildSolverInput(), feeds calculate(), the V_g sweep and
//     the readouts, so the three can no longer disagree about the stack.
//   * the V_g sweep can sweep a pair (both sheets, self-consistently) or a
//     single legacy sheet; its μ and oxide-field readouts come from the solver's
//     own per-sheet output, not from a separate grapheneGate() call.
//   * solver errors (bad pair definitions) are caught and shown, not thrown.
//
// Requires tmm-physics.js v4 (gate pairs + finite-T μ(n)).

const CENTER_WL = 550.0;
const N_HIGH = 2.4, N_LOW = 1.45;
const EPSDC_SIO2 = 3.9;                                                       // v4
const D_HIGH = CENTER_WL / (4 * N_HIGH), D_LOW = CENTER_WL / (4 * N_LOW);

function defaultLayers() {
  const arr = [];
  for (let i = 0; i < 8; i++) {
    arr.push({ n: i % 2 === 0 ? N_HIGH : N_LOW, k: 0, d: i % 2 === 0 ? D_HIGH : D_LOW, epsDC: null });
  }
  return arr;
}

// ---- app state ----
// dielectric: { n, k, d, epsDC }            (epsDC null = not specified)
// graphene:   { type:'graphene', Vg, pair, role, n0 }
//               pair '' → legacy unpaired sheet gated through sidebar t_ox
//               role 'A' holds the pair's V_g; role 'B' is its counter-electrode
//               n0 = intrinsic doping in units of 1e12 cm⁻² (paired sheets only)

let layerState = defaultLayers();
let result = { wavelengths: null, R: null, T: null, A: null, layers: [], graphene: [], warnings: [], gp: null, n_incident: 1.0, n_substrate: 1.5, error: null };

const newGraphene = () => ({ type: 'graphene', Vg: 0, pair: '', role: 'A', n0: 0 });   // v4
const newDielectric = () => ({ n: 1.5, k: 0, d: 100, epsDC: null });                  // v4

// ---- v4: the ONLY place UI state becomes solver input -----------------------

function toSolverLayers(state) {
  return state.map((l) => {
    if (l.type === 'graphene') {
      const s = { type: 'graphene', Vg: l.Vg || 0 };
      if (l.pair) {
        s.pair = l.pair;
        s.role = l.role === 'B' ? 'B' : 'A';
        s.n0_cm2 = (l.n0 || 0) * 1e12;
      }
      return s;
    }
    const s = { n: { re: l.n, im: l.k || 0 }, d: l.d };
    if (l.epsDC > 0) s.epsDC = l.epsDC;
    return s;
  });
}

function pairVoltagesFrom(state) {
  const pv = {};
  state.forEach((l) => { if (l.type === 'graphene' && l.pair && l.role !== 'B') pv[l.pair] = l.Vg || 0; });
  return pv;
}

// override: { kind:'pair', id, Vg } | { kind:'sheet', idx, Vg } | undefined
function buildSolverInput(override) {
  const layers = toSolverLayers(layerState);
  const gp = collectGrapheneParams();
  gp.pairVoltages = pairVoltagesFrom(layerState);
  if (override && override.kind === 'pair') gp.pairVoltages[override.id] = override.Vg;
  if (override && override.kind === 'sheet') layers[override.idx].Vg = override.Vg;
  return { layers, gp };
}

// layer index → index among graphene sheets (the order solveTMM reports them in)
function grapheneOrdinal(layerIdx) {
  let k = -1;
  for (let i = 0; i <= layerIdx; i++) if (layerState[i].type === 'graphene') k++;
  return k;
}
