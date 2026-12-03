// js/app/calculate.js — part of the simulator app (see state.js for overview).

// ---- Calculate ----
//MARK: calculate

function calculate() {
  const n_incident = parseFloat(document.getElementById('n_incident').value) || 1.0;
  const n_substrate = parseFloat(document.getElementById('n_substrate').value) || 1.5;
  const theta = parseFloat(document.getElementById('theta').value) || 0;
  const pol = document.getElementById('pol').value;
  const wlMin = parseFloat(document.getElementById('wl_min').value) || 300;
  const wlMax = parseFloat(document.getElementById('wl_max').value) || 900;
  const wlPts = Math.max(parseInt(document.getElementById('wl_pts').value) || 400, 2);

  const { layers, gp } = buildSolverInput();                                 // v4
  const wavelengths = linspace(wlMin, wlMax, wlPts);
  const warnings = graphenePlacementWarnings();

  let out;
  try {                                                                        // v4
    out = solveTMM(wavelengths, n_incident, n_substrate, layers, theta, pol, gp);
  } catch (err) {
    result = { wavelengths: null, R: null, T: null, A: null, layers: [], graphene: [], warnings, gp,
               n_incident, n_substrate, error: err.message };
    drawChart(); drawDiagram(); updateReadout();
    return;
  }

  result = {
    wavelengths, R: out.R, T: out.T, A: out.A,
    graphene: out.graphene || [],
    warnings, gp, error: null,
    layers: layerState.map((l) => (l.type === 'graphene'
      ? { type: 'graphene', Vg: l.Vg || 0, pair: l.pair || '', role: l.role || 'A' }
      : { n: l.n, k: l.k, d: l.d })),
    n_incident, n_substrate,
  };

  const slider = document.getElementById('probe-slider');
  slider.min = wlMin; slider.max = wlMax;
  slider.value = (wlMin + wlMax) / 2;
  document.getElementById('probe-value').textContent = `${Math.round(slider.value)} nm`;

  drawChart();
  drawDiagram();
  updateReadout();
}
