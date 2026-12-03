// Console test snippets (not loaded by index.html). Paste into the browser console.

//testing if results are accurate
//MARK: testing
//this is pasted into the console

/*
PRESETS[0].apply();
console.log(JSON.stringify(layerState, null, 1));
*/

/*
const solverLayers = layerState.map(l =>
  l.type === 'graphene' ? { type:'graphene', Vg: l.Vg||0 } : { n:{re:l.n, im:l.k||0}, d:l.d }
);
*/

/*
const critLayersVg0 = solverLayers;
const Aat = (wl) => solveTMM([wl], 1.0, 1.5, critLayersVg0, 0, 's').A[0];

const peakWl = refinePeak(Aat, 3000.2, 5, 1e-4);
console.log('refined peak wavelength =', peakWl, '  A =', Aat(peakWl));
*/

/*
const AfieldAtPeak = computeFieldAbsorption([peakWl], 1.0, 1.5, critLayersVg0, 0, 's');
const rtAtPeak = solveTMM([peakWl], 1.0, 1.5, critLayersVg0, 0, 's').A[0];
console.log('A_field =', AfieldAtPeak[0], '   1-R-T =', rtAtPeak, '   diff =', Math.abs(AfieldAtPeak[0]-rtAtPeak));
*/



// getting results for front/back combos

/*
function buildPhysicalCritLayers(lamC, nFront, nBack, Vg) {
  const dH = lamC/(4*N_HIGH), dL = lamC/(4*N_LOW);
  const mirror = (k) => Array.from({length:k}, (_,i) => i%2===0
    ? { n:{re:N_HIGH,im:0}, d:dH } : { n:{re:N_LOW,im:0}, d:dL });
  return [
    ...mirror(nFront),
    { n:{re:N_LOW,im:0}, d:dL/2 },   // physical: real material, half-width
    { type:'graphene', Vg },
    { n:{re:N_LOW,im:0}, d:dL/2 },
    ...mirror(nBack),
  ];
}
*/

/*
for (let nf = 6; nf <= 10; nf++) {
  for (let nb = 14; nb <= 18; nb++) {
    const layers = buildPhysicalCritLayers(3000, nf, nb, 0);
    const pk = refinePeak(wl => solveTMM([wl],1.0,1.5,layers,0,'s').A[0], 3000, 30, 1e-4);
    const A = solveTMM([pk],1.0,1.5,layers,0,'s').A[0];
    console.log(nf, nb, pk.toFixed(3), A.toFixed(5));
  }
}
*/
