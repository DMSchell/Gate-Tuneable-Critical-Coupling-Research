"""make_figures.py - regenerates Figures 1-4 of the shortened manuscript from the tmm-physics.js outputs.
Writes each figure as a vector PDF (for LaTeX) and a 600-dpi PNG (for preview).
Usage: python make_figures.py <sim_dir> <out_dir>"""
import json, os, sys, glob
import numpy as np, matplotlib as mpl, matplotlib.pyplot as plt
from matplotlib.patches import Patch
SIM = sys.argv[1] if len(sys.argv) > 1 else 'sim'; OUT = sys.argv[2] if len(sys.argv) > 2 else '.'
os.makedirs(OUT, exist_ok=True)
mpl.rcParams.update({
    'font.family': 'sans-serif', 'font.sans-serif': ['Arial', 'Helvetica', 'DejaVu Sans'],
    'mathtext.fontset': 'custom', 'mathtext.rm': 'Arial', 'mathtext.it': 'Arial:italic', 'mathtext.bf': 'Arial:bold',
    'font.size': 9, 'axes.labelsize': 9.5, 'xtick.labelsize': 8.5, 'ytick.labelsize': 8.5, 'legend.fontsize': 8.5,
    'axes.spines.top': False, 'axes.spines.right': False, 'axes.linewidth': 0.8,
    'legend.frameon': False, 'lines.solid_capstyle': 'butt',
    'pdf.fonttype': 42, 'ps.fonttype': 42, 'savefig.dpi': 600})
def letter(ax, l, dx=-0.15, dy=1.03): ax.text(dx, dy, f'({l})', transform=ax.transAxes, fontsize=10, va='bottom', ha='left')
L = lambda n: json.load(open(os.path.join(SIM, n)))
RC = {os.path.basename(f)[3:-5]: json.load(open(f)) for f in glob.glob(os.path.join(SIM, 'rc_*.json'))}
CA, CR, CT, GREY = '#D55E00', '#0072B2', '#009E73', '#7f7f7f'   # orange, blue, green, grey
DB, LB, PINK = '#0072B2', '#56B4E9', '#CC79A7'
DASH, DASHDOT = (0, (5, 3)), (0, (6, 2.5, 1.5, 2.5))
lamOn = RC['base']['lamOn']; bs = RC['base']['base']; sw = RC['sweep']['sweep']
Y02 = np.arange(0, 1.01, 0.2)
def save(fig, name):
    for a_ in fig.axes:
        if a_.get_yscale() == 'linear' and a_.get_ylim()[1] <= 1.2 and a_.get_ylim()[1] > 1.0: a_.set_yticks(Y02)
    for ext in ('pdf', 'png'): fig.savefig(os.path.join(OUT, f'{name}.{ext}'), bbox_inches='tight')
    plt.close(fig)

# Figure 1
F = RC['field']; z = np.array(F['z']) / 1000; E2 = np.array(F['E2'])
fig = plt.figure(figsize=(6.9, 4.0)); gs = fig.add_gridspec(2, 2, height_ratios=[1.05, 1], hspace=0.58, wspace=0.36)
ax = fig.add_subplot(gs[0, :])
for Ly in F['layers']: ax.axvspan(Ly['z0'] / 1000, (Ly['z0'] + Ly['d']) / 1000, color='#c8c8c8' if Ly['n'] > 2 else '#eeeeee', lw=0, zorder=0)
ax.plot(z, E2, color='k', lw=1.0, zorder=3)
sA, sB = [s / 1000 for s in F['sheets']]
ax.axvline(sA, color=CR, lw=1.6, zorder=2); ax.axvline(sB, ymax=0.97, color=CR, lw=1.6, ls=DASH, zorder=2)
ax.text(sA - 0.06, 63, '$G_A$ (antinode)', color=CR, ha='right', va='top')
ax.text(sB + 0.08, 63, '$G_B$, gate (node)', color=CR, ha='left', va='top')
ax.text(1.0, 31, 'front mirror\n(HL)$^3$H', ha='center', va='center'); ax.text(7.6, 47, 'back mirror H(LH)$^{10}$', ha='center')
ax.text(-0.5, 25, 'air', ha='center'); ax.text(13.05, 25, 'glass', ha='center')
ax.legend(handles=[Patch(facecolor='#c8c8c8', label='TiO$_2$ ($n$ = 2.4)'), Patch(facecolor='#eeeeee', edgecolor='#999', lw=0.5, label='SiO$_2$ ($n$ = 1.45)')],
          loc='upper right', bbox_to_anchor=(0.995, 1.0), frameon=True, facecolor='white', edgecolor='none', framealpha=1)
ax.set_xlim(z.min(), z.max()); ax.set_ylim(0, 65); ax.set_xlabel('Position along the stack $z$ (µm)'); ax.set_ylabel('$|E|^2/|E_0|^2$')
letter(ax, 'a', -0.065)
ax2 = fig.add_subplot(gs[1, 0]); S_ = RC['spectra']['spectra']
ax2.plot(S_['V0']['wl'], S_['V0']['A'], color='k', lw=1.6, ls=(0, (1, 1.3)), label='0 V')
ax2.plot(S_['V62.3']['wl'], S_['V62.3']['A'], color=DB, lw=1.8, label='62.3 V')
ax2.plot(S_['V180']['wl'], S_['V180']['A'], color='#E69F00', lw=1.6, ls=DASH, label='180 V')
ax2.legend(loc='upper left', bbox_to_anchor=(-0.02, 1.06), handlelength=2.6, labelspacing=0.3)
ax2.set_xlim(2978, 3022); ax2.set_ylim(0, 1.05); ax2.set_xticks([2980, 2990, 3000, 3010, 3020])
ax2.set_xlabel('Wavelength $\\lambda$ (nm)'); ax2.set_ylabel('Absorption $A$'); letter(ax2, 'b', -0.15)
ax3 = fig.add_subplot(gs[1, 1]); sb = RC['spectra']['stopband']
ax3.plot(np.array(sb['wl']) / 1000, sb['R'], color=CA, lw=1.3); ax3.set_xlim(2.2, 3.9); ax3.set_ylim(0, 1.05); ax3.set_xticks([2.4, 2.8, 3.2, 3.6])
ax3.set_xlabel('Wavelength $\\lambda$ (µm)'); ax3.set_ylabel('Reflectance $R$ (62.3 V)')
ax3.annotate('defect resonance\n($\\lambda_{\\rm on}$, $R\\approx0$)', xy=(lamOn / 1000 + 0.01, 0.03), xytext=(3.12, 0.22), color='k',
             arrowprops=dict(arrowstyle='-', color='#333', lw=0.7, shrinkA=0, shrinkB=0))
letter(ax3, 'c', -0.22)
save(fig, 'fig1_device_spectra')

# Figure 2
t3 = L('table3_eps2.45.json'); vs = L('misc_vscan.json')['scan']
pts = {r['V']: (r['A_tr'], r['R_tr'], r['T_tr']) for r in sw}
for r in vs: pts[round(r['V'], 2)] = (r['A'], r['R'], r['T'])
for r in t3['table3']: pts[r['Vg']] = (r['A'], r['R'], r['T'])
Vv = np.array(sorted(pts)); Aa, Rr, Tt = (np.array([pts[v][i] for v in Vv]) for i in range(3))
rows = t3['table3']; Vt = np.array([r['Vg'] for r in rows]); x = np.array([r['x'] for r in rows]); dA = np.array([abs(r['A'] - r['A_cmt']) for r in rows])
fig, axs = plt.subplots(1, 3, figsize=(6.9, 2.2)); plt.subplots_adjust(wspace=0.5)
VT = [0, 60, 120, 180]
a = axs[0]; a.plot(Vv, Aa, color='k', lw=2.0); a.plot(Vv, Rr, color=CA, lw=1.6, ls=DASH); a.plot(Vv, Tt, color=CT, lw=1.6, ls=DASHDOT)
for xx, ls in [(62.3, '--'), (79.6, ':')]: a.axvline(xx, color=GREY, lw=0.8, ls=ls)
a.text(170, 0.38, '$A$', ha='right', fontsize=10); a.text(170, 0.78, '$R$', color=CA, ha='right', fontsize=10); a.text(170, 0.06, '$T$', color=CT, ha='right', fontsize=10)
a.set_xlim(0, 180); a.set_ylim(-0.0, 1.05); a.set_xticks(VT); a.set_xlabel('Gate voltage $V_g$ (V)'); a.set_ylabel('Fraction of incident power'); letter(a, 'a', -0.33)
b2 = axs[1]; b2.semilogy(Vv, 1 - Aa, color='k', lw=1.8); b2.semilogy(Vv, Rr, color=CA, lw=1.6, ls=DASH); b2.semilogy(Vv, Tt, color=CT, lw=1.6, ls=DASHDOT)
for xx, ls in [(62.3, '--'), (79.6, ':')]: b2.axvline(xx, color=GREY, lw=0.8, ls=ls)
b2.set_ylim(1e-8, 3); b2.set_xlim(0, 180); b2.set_xticks(VT); b2.set_yticks([1e-8, 1e-6, 1e-4, 1e-2, 1]); b2.set_yticklabels(['$10^{-8}$', '$10^{-6}$', '$10^{-4}$', '$10^{-2}$', '1'])
b2.yaxis.set_minor_locator(mpl.ticker.NullLocator())
b2.text(150, 0.1, '$1-A$', ha='center', fontsize=10); b2.text(150, 1e-3, '$T$', color=CT, ha='center', fontsize=10); b2.text(68, 2e-7, '$R$', color=CA, fontsize=10)
b2.set_xlabel('Gate voltage $V_g$ (V)'); b2.set_ylabel('Fraction of incident power'); letter(b2, 'b', -0.33)
c = axs[2]; c.plot(Vt, x, 'o-', color='k', ms=4, lw=1.3); c.axhline(1, color=GREY, lw=1.0, ls='--')
c.set_xlim(0, 185); c.set_ylim(0, 1.5); c.set_yticks(np.arange(0, 1.41, 0.2)); c.set_xticks(VT); c.set_xlabel('Gate voltage $V_g$ (V)'); c.set_ylabel('$\\delta/\\gamma_e$ from linewidths')
c2 = c.twinx(); c2.semilogy(Vt, dA, 's', color=CA, ms=4.5, mfc='white', mew=1.0); c2.set_ylim(1e-4, 0.1); c2.set_ylabel('$|A_{\\rm TMM}-A_{\\rm CMT}|$', color=CA)
c2.tick_params(axis='y', which='both', colors=CA); c2.spines['right'].set_visible(True); c2.spines['right'].set_color(CA)
c2.yaxis.set_minor_locator(mpl.ticker.NullLocator())
c.text(100, 0.62, '$\\delta/\\gamma_e$ (●)'); c.text(4, 1.04, '$\\delta=\\gamma_e$', color='#555')
c.text(0.97, 0.88, '□ right axis', color=CA, transform=c.transAxes, ha='right')
letter(c, 'c', -0.33)
save(fig, 'fig2_gate_sweep')

# Figure 3
Vs_ = np.array([r['V'] for r in sw]); an = RC['angle']['angle']; th = np.array([r['th'] for r in an]); at = [r for r in RC['angle']['angle_tracked'] if r['th'] <= 12]
tk = RC['thickA']['thick']; tb = sorted([r for k in RC if k.startswith('thickB') for r in RC[k]['best']], key=lambda r: r['err_pct'])
fig, axs = plt.subplots(2, 2, figsize=(6.9, 4.1)); plt.subplots_adjust(hspace=0.55, wspace=0.36)
a = axs[0, 0]; a.plot(Vs_, [r['A_fixed'] for r in sw], color=DB, lw=1.8, label=f'fixed $\\lambda_{{\\rm on}}$ = {lamOn:.1f} nm')
a.plot(Vs_, [r['A_tr'] for r in sw], color=LB, lw=1.8, ls=DASH, label='re-located at each bias')
a.plot([180], [bs['A180_fixed']], 'o', color=DB, ms=5, clip_on=False); a.plot([180], [bs['A180_tracked']], 's', color=LB, ms=5, clip_on=False)
a.text(173, bs['A180_tracked'] + 0.06, f"{bs['A180_tracked']:.3f}", color=DB, ha='right'); a.text(174, 0.04, f"{bs['A180_fixed']:.3f}", color=DB, ha='right')
a.axvline(62.3, color=GREY, lw=1.0, ls=':'); a.text(66, 0.36, '$V_{\\rm on}$', color='#555', fontsize=8.5)
a.legend(loc='lower left', handlelength=1.8, labelspacing=0.3, fontsize=7.5, borderaxespad=0.2)
a.set_xlim(0, 185); a.set_ylim(0, 1.05); a.set_xticks(range(0, 181, 30)); a.set_xlabel('Gate voltage $V_g$ (V)'); a.set_ylabel('Absorption $A$'); letter(a, 'a', -0.15, 1.06)
b3 = axs[0, 1]; b3.plot(th, [r['A_s'] for r in an], color=DB, lw=1.8, label='s, fixed $\\lambda_{\\rm on}$')
b3.plot(th, [r['A_p'] for r in an], 'o', color=DB, mfc='white', ms=4, mew=1.0, label='p, fixed $\\lambda_{\\rm on}$')
b3.plot([r['th'] for r in at], [r['A_s'] for r in at], color=LB, lw=1.8, ls=DASH, label='s, re-tuned')
b3.plot([r['th'] for r in at], [r['A_p'] for r in at], 's', color=LB, ms=5, label='p, re-tuned', clip_on=False)
b3.legend(loc='lower left', handlelength=2.6, labelspacing=0.3)
b3.set_xlim(-0.3, 12.3); b3.set_xticks(range(0, 13, 2)); b3.set_ylim(0, 1.05); b3.set_xlabel('Angle of incidence $\\theta$ (°)'); b3.set_ylabel('Absorption $A$'); letter(b3, 'b', -0.25, 1.06)
c3 = axs[1, 0]; c3.plot([r['err_pct'] for r in tk], [r['A_623'] for r in tk], color=DB, lw=1.8, label='at 62.3 V')
c3.plot([r['err_pct'] for r in tb], [r['A_best'] for r in tb], color=LB, lw=1.8, ls=DASH, marker='s', ms=5, label='at the best bias')
c3.legend(loc='upper left', bbox_to_anchor=(-0.02, 1.06), handlelength=2.6, labelspacing=0.3)
c3.set_xlim(-1.55, 1.55); c3.set_xticks(np.arange(-1.5, 1.51, 0.5)); c3.xaxis.set_major_formatter(mpl.ticker.FuncFormatter(lambda v, _: f'{v:.1f}'.replace('-', '−'))); c3.set_ylim(0, 1.05); c3.set_xlabel('Defect-layer thickness error (%)'); c3.set_ylabel('Absorption $A$ at $\\lambda_{\\rm on}$'); letter(c3, 'c', -0.15, 1.12)
d3 = axs[1, 1]; d3.plot(Vs_, [r['A_tr'] for r in sw], color='k', lw=1.8, label='no residual doping')
for key, col, ls, lab in [('dop_1e12', PINK, DASH, '$n_0=+10^{12}$ cm$^{-2}$'), ('dop_-1e12', CT, DASHDOT, '$n_0=-10^{12}$ cm$^{-2}$')]:
    s_ = RC[key]['sweep']; d3.plot([r['V'] for r in s_], [r['A_tr'] for r in s_], color=col, lw=1.6, ls=ls, label=lab)
d3.legend(loc='lower left', handlelength=2.6, labelspacing=0.3)
d3.set_xlim(0, 180); d3.set_ylim(0, 1.05); d3.set_xticks(range(0, 181, 30)); d3.set_xlabel('Gate voltage $V_g$ (V)'); d3.set_ylabel('Absorption $A$ (re-located)'); letter(d3, 'd', -0.25, 1.12)
save(fig, 'fig3_operating_tolerances')

# Figure 4
swt = L('misc_atot.json')['sweep']; Vq_ = [r['V'] for r in swt]
fig, ax = plt.subplots(figsize=(3.4, 2.25))
ax.plot(Vq_, [r['A'] for r in swt], color='k', lw=2.0); ax.plot(Vq_, [r['T'] for r in swt], color=CT, lw=1.6, ls=DASHDOT); ax.plot(Vq_, [r['R'] for r in swt], color=CA, lw=1.6, ls=DASH)
ax.text(175, 0.2, '$A$', ha='right', fontsize=10); ax.text(175, 0.86, '$T$', color=CT, ha='right', fontsize=10); ax.text(95, 0.035, '$R$', color=CA, ha='center', fontsize=10)
ax.set_xlim(0, 180); ax.set_ylim(-0.02, 1.0); ax.set_xticks(range(0, 181, 30)); ax.set_xlabel('Gate voltage $V_g$ (V)'); ax.set_ylabel('Fraction of incident power')
save(fig, 'fig4_transmission_switch')
print('figures written to', OUT)
