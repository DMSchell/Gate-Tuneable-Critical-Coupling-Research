// js/app/readout.js — part of the simulator app (see state.js for overview).

// ---- text readout (v4: per-sheet gate diagnostics from the solver) ----

function updateReadout() {
  if (result.error) {
    document.getElementById('readout').innerHTML = `<span class="warn">⚠ ${result.error}</span>` +
      (result.warnings.length ? `<br><span class="warn">⚠ ${result.warnings.join('<br>⚠ ')}</span>` : '');
    return;
  }
  if (!result.wavelengths) return;
  const probeWl = parseFloat(document.getElementById('probe-slider').value);
  const idx = nearestIndex(result.wavelengths, probeWl);

  let RPeakIdx = 0, TPeakIdx = 0, APeakIdx = 0;
  for (let i = 1; i < result.R.length; i++) if (result.R[i] > result.R[RPeakIdx]) RPeakIdx = i;
  for (let i = 1; i < result.T.length; i++) if (result.T[i] > result.T[TPeakIdx]) TPeakIdx = i;
  for (let i = 1; i < result.A.length; i++) if (result.A[i] > result.A[APeakIdx]) APeakIdx = i;

  let html =
    `Probe: λ = ${result.wavelengths[idx].toFixed(1)} nm &nbsp; R = ${fmt(result.R[idx])} &nbsp; T = ${fmt(result.T[idx])} &nbsp; A = ${fmt(result.A[idx], 8)}<br>` +
    `Peak reflectance: R_max = ${fmt(result.R[RPeakIdx])} at λ = ${result.wavelengths[RPeakIdx].toFixed(1)} nm <br>` +
    `Peak transmission: T_max = ${fmt(result.T[TPeakIdx])} at λ = ${result.wavelengths[TPeakIdx].toFixed(1)} nm <br>` +
    `Peak absorption: A_max = ${fmt(result.A[APeakIdx], 8)} at λ = ${result.wavelengths[APeakIdx].toFixed(1)} nm <br>`;

  if (result.graphene && result.graphene.length) {
    const T_eV = KB_EV * ((result.gp && result.gp.T_K) || 300);
    const probeE = EV_NM / result.wavelengths[idx];
    result.graphene.forEach((g, k) => {
      const s = grapheneSigma(probeE, g.mu_eV, T_eV, g.Gamma_meV * 1e-3);
      const sr = (s.re / SIGMA0), si = (s.im / SIGMA0);
      const lam = isFinite(g.lambdaPauli_nm) ? `${(g.lambdaPauli_nm / 1000).toFixed(2)} µm` : '—';
      const gate = g.pair
        ? `pair "${g.pair}" ${g.role} | V_g=${g.Vg} V | t_ox=${g.t_ox_nm.toFixed(1)} nm | C_g=${(g.Cg_Fm2 * 1e5).toFixed(2)} nF/cm² | ` +
          `E_ox=${g.E_oxide_MVcm.toFixed(2)} MV/cm | V_quantum=${g.V_quantum.toFixed(3)} V`
        : `legacy | V_g=${g.Vg} V | ext. plate t_ox=${result.gp.tox_nm} nm, ` +
          `C_g=${((EPS0 * result.gp.epsOx) / (result.gp.tox_nm * 1e-9) * 1e5).toFixed(2)} nF/cm²`;
      html += `<br>G${k + 1}: ${gate} | n=${g.n_cm2.toExponential(2)} cm⁻² | E_F=${fmt(g.mu_eV)} eV | ` +
              `P-B edge: ${lam} | Γ=${g.Gamma_meV.toFixed(1)} meV (τ=${g.tau_fs.toFixed(1)} fs) | ` +
              `σ/σ₀ @probe = ${sr.toFixed(2)} ${si < 0 ? '−' : '+'} ${Math.abs(si).toFixed(2)}i`;
    });
  }
  if (result.warnings && result.warnings.length) {
    html += `<br><span class="warn">⚠ ${result.warnings.join('<br>⚠ ')}</span>`;
  }

  document.getElementById('readout').innerHTML = html;
}
