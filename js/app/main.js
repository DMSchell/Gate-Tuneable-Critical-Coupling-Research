// js/app/main.js — part of the simulator app (see state.js for overview).

// ---- wire up controls ----
//MARK: controls

document.getElementById('calc-btn').addEventListener('click', calculate);
document.getElementById('add-layer-btn').addEventListener('click', addLayer);
document.getElementById('reset-btn').addEventListener('click', resetToExample);

document.getElementById('probe-slider').addEventListener('input', (e) => {
  document.getElementById('probe-value').textContent = `${Math.round(e.target.value)} nm`;
  drawChart();
  drawDiagram();
  updateReadout();
});

document.getElementById('vg-run-btn').addEventListener('click', runLayerVgSweep);
document.getElementById('vg-probe-slider').addEventListener('input', (e) => {
  const idx = parseInt(e.target.value);
  drawVgChart();
  updateVgReadout(idx);
});
drawVgChart();

(function checkStylesheetVersion() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--layout-version').trim();
  if (v === '4') return;
  const box = document.createElement('div');
  box.className = 'css-outdated';
  box.style.cssText = 'background:#fbeaea;color:#b23b3b;font-size:12px;padding:8px 10px;border-radius:6px;margin-bottom:10px;';
  box.textContent = 'style.css is out of date for this app.js — replace it with the v4 file and hard-refresh (Ctrl/Cmd+Shift+R).';
  const scroll = document.querySelector('.sidebar-scroll');
  scroll.insertBefore(box, scroll.firstChild);
})();

renderLayers();
calculate();
