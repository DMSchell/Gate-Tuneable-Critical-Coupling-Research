// js/app/helpers.js — part of the simulator app (see state.js for overview).

// ---- small helpers ----
//MARK: helpers

function linspace(a, b, n) {
  const arr = new Array(n);
  for (let i = 0; i < n; i++) arr[i] = a + (b - a) * i / (n - 1);
  return arr;
}

function nearestIndex(arr, v) {
  let lo = 0, hi = arr.length - 1;
  if (v <= arr[0]) return 0;
  if (v >= arr[hi]) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < v) lo = mid; else hi = mid;
  }
  return (v - arr[lo] < arr[hi] - v) ? lo : hi;
}

function collectGrapheneParams() {
  const v = (id, dflt) => {
    const x = parseFloat(document.getElementById(id).value);
    return isFinite(x) ? x : dflt;
  };
  return {
    epsOx: v('gr_epsOx', 3.9), tox_nm: v('gr_tox', 285), VDirac: v('gr_vdirac', 0),
    T_K: v('gr_TK', 300), nimp_cm2: v('gr_nimp', 1e11), epsG: v('gr_epsG', 2.45),
    vF: v('gr_vF', 1.0e6),
  };
}

// v4: pair checks, reported BEFORE the solver would throw on them
function graphenePlacementWarnings() {
  const w = [];
  const pairs = {};
  layerState.forEach((l, i) => {
    if (l.type !== 'graphene') return;
    if (layerState[i + 1] && layerState[i + 1].type === 'graphene')
      w.push(`Layers ${i + 1}–${i + 2}: adjacent graphene sheets are coincident (their conductivities add).`);
    if (l.pair) (pairs[l.pair] = pairs[l.pair] || []).push(i);
    else w.push(`Layer ${i + 1}: unpaired sheet — uses the legacy external-plate gate (sidebar t_ox = ${collectGrapheneParams().tox_nm} nm), not a modeled oxide.`);
  });
  for (const [id, idxs] of Object.entries(pairs)) {
    if (idxs.length !== 2) { w.push(`Pair "${id}": needs exactly 2 sheets, has ${idxs.length}.`); continue; }
    const [a, b] = idxs;
    const roles = idxs.map((i) => layerState[i].role === 'B' ? 'B' : 'A').sort().join('');
    if (roles !== 'AB') w.push(`Pair "${id}": needs one role-A and one role-B sheet (has ${roles}).`);
    const between = layerState.slice(a + 1, b);
    if (!between.length) w.push(`Pair "${id}": no oxide between layers ${a + 1} and ${b + 1}.`);
    if (between.some((l) => l.type === 'graphene')) w.push(`Pair "${id}": another graphene sheet lies between its sheets.`);
    between.forEach((l, j) => {
      if (l.type !== 'graphene' && !(l.epsDC > 0))
        w.push(`Pair "${id}": oxide layer ${a + 2 + j} has no ε_DC — set it (SiO₂ = 3.9).`);
    });
  }
  return w;
}
