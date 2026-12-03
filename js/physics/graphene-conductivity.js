// js/physics/graphene-conductivity.js — Graphene gate electrostatics, scattering and Kubo conductivity.

// ---- graphene: gate electrostatics & material params ----------------------
//MARK: graphene params

const GRAPHENE_DEFAULTS = {
  VDirac:   0,      // V.
  epsOx:    3.9,    // SiO2
  tox_nm:   285,    // nm.  Standard visibility thickness
  T_K:      300,    // K
  vF:       1.0e6,  // m/s
  nimp_cm2: 1e11,   // charged impurities /cm²
  epsG:     3.9,    // env. dielectric const ≈ (ε_SiO2 + ε_SiO2)/2 for graphene on SiO2
};

function grapheneGate(Vg, gp) {
  const Cg = (EPS0 * gp.epsOx) / (gp.tox_nm * 1e-9);       // F/m²
  const n_m2 = (Cg * (Vg - gp.VDirac)) / E_CHARGE;          // 1/m² (signed)
  const mu_J = HBAR * gp.vF * Math.sqrt(Math.PI * Math.abs(n_m2)) * Math.sign(n_m2);
  return { n_m2, mu_eV: mu_J / E_CHARGE };
}

// Charged-impurity collision rate, Falkovsky (2008):
//   τ⁻¹ = 2π² e⁴ n_imp / (ħ ε_g² ε_char)   [GAUSSIAN units]
// Converted to SI via e² → e²/(4πε0):
//   τ⁻¹ = e⁴ n_imp / (8 ε0² ħ ε_g² ε_char)
// ε_char = characteristic electron energy ≈ max(|E_F|, kB·T)  (floored at 1 meV)
function grapheneScattering(mu_eV, T_eV, gp) {
  const echar_J = Math.max(Math.abs(mu_eV), T_eV, 1e-3) * E_CHARGE;
  const nimp_m2 = gp.nimp_cm2 * 1e4;
  const invTau = Math.pow(E_CHARGE, 4) * nimp_m2 /
                 (8 * EPS0 * EPS0 * HBAR * gp.epsG * gp.epsG * echar_J); // 1/s
  return { tau_s: 1 / invTau, Gamma_eV: (HBAR * invTau) / E_CHARGE };
}

// ---- graphene: Kubo conductivity σ(ω, μ) ----------------------------------
// All energies (photon E, μ, T, Γ) in eV. Returns sheet conductance {re, im} in S.
// Electron-hole symmetric: σ(μ) = σ(−μ), so |μ| is used throughout.
//MARK: Kubo

// ln(2 cosh x), overflow-safe
function ln2cosh(x) {
  const ax = Math.abs(x);
  return ax + Math.log1p(Math.exp(-2 * ax));
}

// G(x) = sinh(x/T) / (cosh(μ/T) + cosh(x/T)), overflow-safe (x ≥ 0, μ ≥ 0)
function grapheneG(x, mu, T) {
  const u = x / T, m = mu / T, M = Math.max(u, m);
  const eu = Math.exp(u - M), eun = Math.exp(-u - M);
  const em = Math.exp(m - M), emn = Math.exp(-m - M);
  return (eu - eun) / (em + emn + eu + eun);
}

// dG/dx = [cosh(x/T)cosh(μ/T) + 1] / (T (cosh(μ/T) + cosh(x/T))²), overflow-safe
function grapheneGprime(x, mu, T) {
  const u = x / T, m = mu / T, M = Math.max(u, m);
  const a = Math.exp(u - M) + Math.exp(-u - M);  // 2 cosh(u) e^{-M}
  const b = Math.exp(m - M) + Math.exp(-m - M);  // 2 cosh(m) e^{-M}
  const num = 0.25 * a * b + Math.exp(-2 * M);   // (cosh u cosh m + 1) e^{-2M}
  const den = T * Math.pow((a + b) / 2, 2);      // T (cosh m + cosh u)² e^{-2M}
  return num / den;
}

function simpson(f, a, b, n) { // n must be even
  if (b - a <= 0) return 0;
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let k = 1; k < n; k++) s += f(a + k * h) * (k % 2 ? 4 : 2);
  return (s * h) / 3;
}

function grapheneSigma(E_eV, mu_eV, T_eV, Gamma_eV) {
  const w  = Math.max(E_eV, 1e-6);
  const T  = Math.max(T_eV, 1e-5);
  const mu = Math.abs(mu_eV);
  const G  = Math.max(Gamma_eV, 1e-9);

  // --- intraband (Drude): (2ie²T/πħ(ω+iΓ)) ln[2cosh(μ/2T)]
  // i/(ω+iΓ) = (Γ + iω)/(ω² + Γ²)
  const pref = (2 * E2_OVER_HBAR / Math.PI) * T * ln2cosh(mu / (2 * T));
  const d2 = w * w + G * G;
  let sRe = (pref * G) / d2;
  let sIm = (pref * w) / d2;

  // --- interband: σ0 [ G(ω/2) + (4iω/π) ∫₀^∞ (G(ε)−G(ω/2))/(ω²−4ε²) dε ]
  const G0  = grapheneG(w / 2, mu, T);
  const Gp0 = grapheneGprime(w / 2, mu, T);
  const Lam = Math.max(w, 2 * mu) + 40 * T + 2;  // upper cutoff (eV)

  const f = (eps) => {
    const dm = w - 2 * eps;
    if (Math.abs(dm) < 1e-7 * (w + 1)) return -Gp0 / (4 * w); // removable point
    return (grapheneG(eps, mu, T) - G0) / (dm * (w + 2 * eps));
  };

  let pts = [Math.max(0, mu - 10 * T), mu + 10 * T, 0.5 * w, w]
    .filter((x) => x > 0 && x < Lam);
  pts.push(0, Lam);
  pts.sort((a, b) => a - b);
  pts = pts.filter((x, i) => i === 0 || x - pts[i - 1] > 1e-12);

  let I = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const width = pts[i + 1] - pts[i];
    const n0 = Math.max(120, Math.ceil(40 * width / T));
    const nEven = n0 % 2 === 0 ? n0 : n0 + 1;  // simpson requires even n
    I += simpson(f, pts[i], pts[i + 1], nEven);
  } 

  I += -((1 - G0) / (4 * w)) * Math.log((2 * Lam + w) / (2 * Lam - w));

  sRe += SIGMA0 * G0;
  sIm += SIGMA0 * (4 * w / Math.PI) * I;

  return { re: sRe, im: sIm };
}

// Effective-medium equivalent (FOR CROSS-VALIDATION ONLY — the solver uses the
// boundary-condition method): n_eff = sqrt(1 + iσ/(ε0 ω d)), d ≈ 0.34 nm.
function grapheneEffectiveIndex(sigma, wl_nm, d_nm) {
  const d = (d_nm || 0.34) * 1e-9;
  const omega = (2 * Math.PI * 2.99792458e8) / (wl_nm * 1e-9); // rad/s
  const s = 1 / (EPS0 * omega * d);
  // ε = 1 + iσs  →  {re: 1 − σ_im·s, im: σ_re·s}
  return cSqrt({ re: 1 - sigma.im * s, im: sigma.re * s });
}
