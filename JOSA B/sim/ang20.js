
const S = require('./common.js'); const P = S.pairedStack();
const lam = S.peak(P, S.gpAt(62.3), 3001.7, 2, 'A').wl;
const s = S.solve1(lam, P, S.gpAt(62.3), 20, 's').A, p = S.solve1(lam, P, S.gpAt(62.3), 20, 'p').A;
require('fs').writeFileSync(__dirname + '/rc_ang20.json', JSON.stringify({ lam, s, p })); console.log('ok');
