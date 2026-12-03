// js/paper-figures/init.js — wires the paper-figure buttons; exposes window.PaperFigures.

const PaperFigures = (() => {
  'use strict';
  const { NS, C_LIGHT, $, tick, num, optNum, env, sweepSettings, currentTarget, vOnOf, stackAt, A1, findPeak, fwhm, goldenMax, lambdaOn, css, color, SUP, pow10Label, niceTicks, el, drawLineChart, axisTicks, legendHTML, SERIES, runner } = PF;
  const { fieldProfile, drawVgLogChart, runField, runSpectra, runCMT, runOnOff, runAngle, runThickness, runDoping } = PF;

  // ---- wiring -----------------------------------------------------------------

  function init() {
    // Fig 2b redraws whenever app.js redraws the V_g chart (after a sweep and on
    // every slider move), so it always shows the same sweep.
    if (typeof drawVgChart === 'function') {
      const original = drawVgChart;
      drawVgChart = function () { original(); drawVgLogChart(); };            // eslint-disable-line no-global-assign
    }
    drawVgLogChart();

    const blank = (id, msg) => drawLineChart(id, { H: 300, empty: msg });
    blank('pf-field-chart', 'Press "Compute field" to see |E|²/|E0|² along the stack');
    blank('pf-spec-chart', 'Press "Compute spectra" to compare A(λ) at several V_g');
    blank('pf-cmt-chart', 'Press "Run CMT check" to extract δ/γe from linewidths');
    blank('pf-onoff-chart', 'Press "Run" to compare fixed-λ and re-located A(V_g)');
    blank('pf-angle-chart', 'Press "Run angle sweep" to see the angular acceptance');
    blank('pf-thick-chart', 'Press "Run thickness sweep" to see the fabrication tolerance');
    blank('pf-dop-chart', 'Press "Run doping sweep" to see how residual doping moves critical coupling');

    runner('pf-field-btn', 'pf-field-status', runField);
    runner('pf-spec-btn', 'pf-spec-status', runSpectra);
    runner('pf-cmt-btn', 'pf-cmt-status', runCMT);
    runner('pf-onoff-btn', 'pf-onoff-status', runOnOff);
    runner('pf-angle-btn', 'pf-angle-status', runAngle);
    runner('pf-thick-btn', 'pf-thick-status', runThickness);
    runner('pf-dop-btn', 'pf-dop-status', runDoping);
  }

  init();

  return { fieldProfile, drawLineChart, findPeak, fwhm,
           runField, runSpectra, runCMT, runOnOff, runAngle, runThickness, runDoping };

})();
