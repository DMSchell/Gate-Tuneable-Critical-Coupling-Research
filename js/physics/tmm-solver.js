// js/physics/tmm-solver.js — Transfer-matrix building blocks and the main solveTMM solver.

// ---- optics building blocks -----------------------------------

function cosThetaInLayer(nIncidentRe, theta0Rad, nLayer) {
  const beta = nIncidentRe * Math.sin(theta0Rad);
  const ratio = cDiv({ re: beta, im: 0 }, nLayer);
  const inside = cSub({ re: 1, im: 0 }, cMul(ratio, ratio));
  return cSqrt(inside);
}

function fresnelRT(ni, nj, cosI, cosJ, pol) {
  let r, t;
  if (pol === "s") {
    const num = cSub(cMul(ni, cosI), cMul(nj, cosJ));
    const den = cAdd(cMul(ni, cosI), cMul(nj, cosJ));
    r = cDiv(num, den);
    t = cDiv(cScaleR(cMul(ni, cosI), 2), den);
  } else {
    const num = cSub(cMul(nj, cosI), cMul(ni, cosJ));
    const den = cAdd(cMul(nj, cosI), cMul(ni, cosJ));
    r = cDiv(num, den);
    t = cDiv(cScaleR(cMul(ni, cosI), 2), den);
  }
  return [r, t];
}

function matMul2(A, B) {
  return [
    [cAdd(cMul(A[0][0], B[0][0]), cMul(A[0][1], B[1][0])), cAdd(cMul(A[0][0], B[0][1]), cMul(A[0][1], B[1][1]))],
    [cAdd(cMul(A[1][0], B[0][0]), cMul(A[1][1], B[1][0])), cAdd(cMul(A[1][0], B[0][1]), cMul(A[1][1], B[1][1]))],
  ];
}

// ---- graphene interface matrix ---------------------------------------------
// Derived from E-tangential continuity and the
// H-tangential jump = surface current σE. At σ = 0 both reduce to the
// legacy Fresnel matrix (1/t)[[1,r],[r,1]]
//MARK: graphene interface matrix
//
// s-pol:  η = n2cos2/(n1cos1),  ξ = σ η0 /(n1 cos1)
//   D = ½ [[1+η+ξ, 1−η+ξ], [1−η−ξ, 1+η−ξ]]
//   (off-diagonal ξ signs are TRANSPOSED vs. Zhan's printed matrix — required
//    by this code's conventions; validated against the thin-film Airy limit.)
// p-pol:  ν = n2/n1, γ = cos2/cos1, ζ = σ η0 cos2 / n1
//   D = ½ [[ν+γ+ζ, ν−γ−ζ], [ν−γ+ζ, ν+γ−ζ]]
//   (equals (n2/n1) × Zhan's p-matrix: their amplitudes are H-referenced.)
function grapheneInterfaceMatrix(ni, nj, cosI, cosJ, pol, sigma) {
  const sEta = { re: sigma.re * ETA0, im: sigma.im * ETA0 };
  const one = { re: 1, im: 0 };
  if (pol === "s") {
    const q1 = cMul(ni, cosI);
    const eta = cDiv(cMul(nj, cosJ), q1);
    const xi = cDiv(sEta, q1);
    return [
      [cScaleR(cAdd(cAdd(one, eta), xi), 0.5), cScaleR(cAdd(cSub(one, eta), xi), 0.5)],
      [cScaleR(cSub(cSub(one, eta), xi), 0.5), cScaleR(cSub(cAdd(one, eta), xi), 0.5)],
    ];
  } else {
    const nu = cDiv(nj, ni);
    const gam = cDiv(cosJ, cosI);
    const zeta = cDiv(cMul(sEta, cosJ), ni);
    return [
      [cScaleR(cAdd(cAdd(nu, gam), zeta), 0.5), cScaleR(cSub(cSub(nu, gam), zeta), 0.5)],
      [cScaleR(cAdd(cSub(nu, gam), zeta), 0.5), cScaleR(cSub(cAdd(nu, gam), zeta), 0.5)],
    ];
  }
}

// ---- the main solver --------------------------------------------------------
//MARK: main solver
// layers: array of either
//   { type: "dielectric" (or omitted), n: {re, im}, d }   d in nm
//   { type: "graphene", Vg }                              zero thickness
// grapheneParams: optional partial override of GRAPHENE_DEFAULTS.
// Returns { R, T, A, graphene: [per-sheet info] }. Fully backward compatible:
// with no graphene layers the numerics are identical to v1.
function solveTMM(wavelengths, nIncidentRe, nSubstrateRe, layers, theta0Deg, pol, grapheneParams) {
  const gp = Object.assign({}, GRAPHENE_DEFAULTS, grapheneParams || {});
  const T_eV = KB_EV * gp.T_K;

  // Split the layer list into optical media + per-interface graphene sheets.
  const mediaLayers = [];
  const ifaceGraphene = []; // ifaceGraphene[i] = array of sheet descriptors at interface i, or null
  const grapheneInfo = [];
  let pending = null;
  const doping = resolveGrapheneDoping(layers, gp, gp.pairVoltages || {});
  let gk = 0;
  const sigmaCache = new Map();

  for (const L of layers) {
    if (L.type === "graphene") {
      const dop = doping[gk++];
      const { n_m2, mu_eV } = dop;
      const { tau_s, Gamma_eV } = grapheneScattering(mu_eV, T_eV, gp);
      const desc = { mu_eV, Gamma_eV };
      const sKey = Math.abs(mu_eV) + '|' + Gamma_eV;
      if (!sigmaCache.has(sKey)) sigmaCache.set(sKey, wavelengths.map((wl) =>
        grapheneSigma(EV_NM / wl, mu_eV, T_eV, Gamma_eV)));
      desc.sigmaArr = sigmaCache.get(sKey);
      grapheneInfo.push({
        Vg: dop.Vg, pair: dop.pair || null, role: dop.role || null,
        E_oxide_MVcm: dop.E_oxide_MVcm, t_ox_nm: dop.t_ox_nm,
        Cg_Fm2: dop.Cg_Fm2, V_quantum: dop.V_quantum, V_oxide: dop.V_oxide,
        n_cm2: n_m2 * 1e-4,
        mu_eV,
        tau_fs: tau_s * 1e15,
        Gamma_meV: Gamma_eV * 1e3,
        lambdaPauli_nm: Math.abs(mu_eV) > 1e-4 ? EV_NM / (2 * Math.abs(mu_eV)) : Infinity,
      });
      pending = pending ? pending.concat([desc]) : [desc];
    } else {
      ifaceGraphene.push(pending);
      pending = null;
      mediaLayers.push(L);
    }
  }
  ifaceGraphene.push(pending); // last interface (into substrate)

  const theta0 = (theta0Deg * Math.PI) / 180;
  const nLambda = wavelengths.length;
  const R = new Array(nLambda);
  const T = new Array(nLambda);
  const A = new Array(nLambda);

  const nIncident = { re: nIncidentRe, im: 0 };
  const nSubstrate = { re: nSubstrateRe, im: 0 };

  for (let w = 0; w < nLambda; w++) {
    const wl = wavelengths[w];

    const nFull = [nIncident, ...mediaLayers.map((l) => l.n), nSubstrate];
    const cosList = nFull.map((n) => cosThetaInLayer(nIncidentRe, theta0, n));

    let M = [
      [{ re: 1, im: 0 }, { re: 0, im: 0 }],
      [{ re: 0, im: 0 }, { re: 1, im: 0 }],
    ];

    const nInterfaces = nFull.length - 1;
    for (let i = 0; i < nInterfaces; i++) {
      const ni = nFull[i];
      const nj = nFull[i + 1];
      const cosI = cosList[i];
      const cosJ = cosList[i + 1];

      let D;
      const sheets = ifaceGraphene[i];
      if (sheets && sheets.length) {
        let sig = { re: 0, im: 0 };
        for (const dsc of sheets) sig = cAdd(sig, dsc.sigmaArr[w]); // coincident sheets: currents add
        D = grapheneInterfaceMatrix(ni, nj, cosI, cosJ, pol, sig);
      } else {
        const [r, t] = fresnelRT(ni, nj, cosI, cosJ, pol);
        D = [
          [cDiv({ re: 1, im: 0 }, t), cDiv(r, t)],
          [cDiv(r, t), cDiv({ re: 1, im: 0 }, t)],
        ];
      }
      M = matMul2(M, D);

      const isLastInterface = i === nInterfaces - 1;
      if (!isLastInterface) {
        const d = mediaLayers[i].d;
        const k0 = (2 * Math.PI) / wl;
        const phase = cScaleR(cMul(nj, cosJ), k0 * d);
        const iPhase = { re: -phase.im, im: phase.re };
        const negIPhase = { re: phase.im, im: -phase.re };
        const P = [
          [cExp(negIPhase), { re: 0, im: 0 }],
          [{ re: 0, im: 0 }, cExp(iPhase)],
        ];
        M = matMul2(M, P);
      }
    }

    const rTot = cDiv(M[1][0], M[0][0]);
    const tTot = cDiv({ re: 1, im: 0 }, M[0][0]);

    const Rw = cAbs2(rTot);
    const cos0 = cosList[0];
    const cosS = cosList[cosList.length - 1];
    const Tw = ((nSubstrateRe * cosS.re) / (nIncidentRe * cos0.re)) * cAbs2(tTot);

    R[w] = Rw;
    T[w] = Tw;
    A[w] = 1 - Rw - Tw;
  }

  return { R, T, A, graphene: grapheneInfo };
}
