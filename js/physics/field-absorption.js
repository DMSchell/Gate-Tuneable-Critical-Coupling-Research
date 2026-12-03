// js/physics/field-absorption.js — Field-based absorption cross-check and peak refinement.

// ---- independent field-based absorption cross-check (graphene sheet) ----
//MARK: independent absorp cross check
// Computes A_field = Re(sigma)*|E_tan|^2 * eta0 / (n_incident * cos(theta0))
// directly from the local tangential E-field at ONE graphene sheet, via a
// partial transfer-matrix product. This is independent of the R,T algebra
// used elsewhere (A = 1-R-T there), so it can catch bugs that a comparison
// against 1-R-T cannot, in particular in the asymmetric-media T-correction.
//
// LIMITATION: s-pol only. In this code's p-pol basis the characteristic
// matrix components are H-referenced, not E-referenced, so E_tan != A+B
// there without an extra conversion. Do not use for p-pol yet.

function cInv2(M) {
  const det = cSub(cMul(M[0][0], M[1][1]), cMul(M[0][1], M[1][0]));
  return [
    [cDiv(M[1][1], det), cScaleR(cDiv(M[0][1], det), -1)],
    [cScaleR(cDiv(M[1][0], det), -1), cDiv(M[0][0], det)],
  ];
}

function computeFieldAbsorption(wavelengths, nIncidentRe, nSubstrateRe, layers, theta0Deg, pol, grapheneParams, sheetOccurrence) {
  if (pol !== 's') {
    throw new Error('computeFieldAbsorption: s-pol only (see p-pol basis note above).');
  }
  const occ = sheetOccurrence || 0;
  const gp = Object.assign({}, GRAPHENE_DEFAULTS, grapheneParams || {});
  const T_eV = KB_EV * gp.T_K;

  const mediaLayers = [];
  const ifaceGraphene = [];
  let pending = null;
  let sheetCount = -1;
  let targetInterfaceIdx = -1;
  let targetDescs = null;

  const flushInterface = () => {
    ifaceGraphene.push(pending);
    if (pending) {
      sheetCount++;
      if (sheetCount === occ) {
        targetInterfaceIdx = ifaceGraphene.length - 1;
        targetDescs = pending;
      }
    }
    pending = null;
  };

  const doping = resolveGrapheneDoping(layers, gp, gp.pairVoltages || {});   // v4
  let gk = 0;
  for (const L of layers) {
    if (L.type === 'graphene') {
      const { mu_eV } = doping[gk++];
      const { Gamma_eV } = grapheneScattering(mu_eV, T_eV, gp);
      pending = pending ? pending.concat([{ mu_eV, Gamma_eV }]) : [{ mu_eV, Gamma_eV }];
    } else {
      flushInterface();
      mediaLayers.push(L);
    }
  }
  flushInterface();

  if (targetInterfaceIdx === -1) {
    throw new Error(`computeFieldAbsorption: no graphene sheet occurrence #${occ} found.`);
  }

  const theta0 = (theta0Deg * Math.PI) / 180;
  const nIncident = { re: nIncidentRe, im: 0 };
  const nSubstrate = { re: nSubstrateRe, im: 0 };
  const Afield = new Array(wavelengths.length);

  for (let w = 0; w < wavelengths.length; w++) {
    const wl = wavelengths[w];
    const nFull = [nIncident, ...mediaLayers.map(l => l.n), nSubstrate];
    const cosList = nFull.map(n => cosThetaInLayer(nIncidentRe, theta0, n));

    let M = [[{ re: 1, im: 0 }, { re: 0, im: 0 }], [{ re: 0, im: 0 }, { re: 1, im: 0 }]];
    let Mleft = null;
    const nInterfaces = nFull.length - 1;

    let sigTarget = { re: 0, im: 0 };
    for (const d of targetDescs) sigTarget = cAdd(sigTarget, grapheneSigma(EV_NM / wl, d.mu_eV, T_eV, d.Gamma_eV));

    for (let i = 0; i < nInterfaces; i++) {
      if (i === targetInterfaceIdx) Mleft = M;

      const ni = nFull[i], nj = nFull[i + 1];
      const cosI = cosList[i], cosJ = cosList[i + 1];
      let D;
      const sheets = ifaceGraphene[i];
      if (sheets && sheets.length) {
        let sig = { re: 0, im: 0 };
        for (const dsc of sheets) sig = cAdd(sig, grapheneSigma(EV_NM / wl, dsc.mu_eV, T_eV, dsc.Gamma_eV));
        D = grapheneInterfaceMatrix(ni, nj, cosI, cosJ, pol, sig);
      } else {
        const [r, t] = fresnelRT(ni, nj, cosI, cosJ, pol);
        D = [[cDiv({ re: 1, im: 0 }, t), cDiv(r, t)], [cDiv(r, t), cDiv({ re: 1, im: 0 }, t)]];
      }
      M = matMul2(M, D);

      const isLast = i === nInterfaces - 1;
      if (!isLast) {
        const d = mediaLayers[i].d;
        const k0 = (2 * Math.PI) / wl;
        const phase = cScaleR(cMul(nj, cosJ), k0 * d);
        const iPhase = { re: -phase.im, im: phase.re };
        const negIPhase = { re: phase.im, im: -phase.re };
        const P = [[cExp(negIPhase), { re: 0, im: 0 }], [{ re: 0, im: 0 }, cExp(iPhase)]];
        M = matMul2(M, P);
      }
    }

    const rTot = cDiv(M[1][0], M[0][0]);
    const invMleft = cInv2(Mleft);
    const frontVec = [{ re: 1, im: 0 }, rTot];
    const Eplus = cAdd(cMul(invMleft[0][0], frontVec[0]), cMul(invMleft[0][1], frontVec[1]));
    const Eminus = cAdd(cMul(invMleft[1][0], frontVec[0]), cMul(invMleft[1][1], frontVec[1]));
    const Etan = cAdd(Eplus, Eminus);

    const cos0 = cosList[0];
    Afield[w] = (sigTarget.re * cAbs2(Etan) * ETA0) / (nIncidentRe * cos0.re);
  }

  return Afield;
}

function refinePeak(fn, guessWl, windowNm, tolNm) {
  let lo = guessWl - windowNm, hi = guessWl + windowNm;
  for (let iter = 0; iter < 40 && (hi - lo) > tolNm; iter++) {
    const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
    if (fn(m1) < fn(m2)) lo = m1; else hi = m2;
  }
  return (lo + hi) / 2;
}
