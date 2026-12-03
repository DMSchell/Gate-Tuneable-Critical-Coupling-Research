// js/physics/constants.js — Physical constants (SI).

// ---- physical constants (SI) ---------------------------------------------
//MARK: physical constants

const E_CHARGE = 1.602176634e-19;   // C
const HBAR     = 1.054571817e-34;   // J·s
const EPS0     = 8.8541878128e-12;  // F/m
const KB_EV    = 8.617333262e-5;    // eV/K
const ETA0     = 376.730313668;     // Ohm, vacuum impedance
const EV_NM    = 1239.841984;       // (eV)·(nm): E[eV] = 1239.84/λ[nm]

const E2_OVER_HBAR = (E_CHARGE * E_CHARGE) / HBAR; // ≈ 2.4341e-4 S
const SIGMA0       = E2_OVER_HBAR / 4;             // universal σ0 = e²/4ħ ≈ 6.085e-5 S
