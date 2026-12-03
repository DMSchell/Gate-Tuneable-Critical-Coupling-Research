// Loads the web app's solver (js/physics/*.js) and its DOM-free helpers (js/app/*.js) into one Node context,
// in the same order index.html loads them, so the scripts here run the exact code the browser app uses.
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, Map, Set, Array, Object, JSON, Number, isFinite, Infinity, Error };
vm.createContext(ctx);
const FILES = ['physics/complex.js', 'physics/constants.js', 'physics/graphene-conductivity.js', 'physics/tmm-solver.js',
               'physics/field-absorption.js', 'physics/gate-pairs.js', 'app/state.js', 'app/helpers.js', 'app/validation.js'];
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
vm.runInContext('console.table = (o) => console.log(JSON.stringify(o, null, 1));', ctx);
// top-level `const` bindings are not properties of the context object — mirror them
vm.runInContext('Object.assign(globalThis, { E_CHARGE, HBAR, EPS0, KB_EV, ETA0, EV_NM, E2_OVER_HBAR, SIGMA0, GRAPHENE_DEFAULTS, N_HIGH, N_LOW });', ctx);
module.exports = ctx;
