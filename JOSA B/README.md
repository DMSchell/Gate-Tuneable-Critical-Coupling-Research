# JOSA B paper: simulations and figures

This folder reproduces every number and figure in the paper
**"Gate-tunable critical coupling and absorption switching in an all-dielectric graphene–Bragg microcavity"** (D. Schell, submitted to *JOSA B*).

All calculations use the same transfer-matrix solver as the interactive web app in this repository (`../js/physics/`), loaded unchanged into Node.js.

## Layout

```
JOSA B/
├── make_figures.py      # draws Figures 1–4 from the results in sim/
├── requirements.txt     # Python packages for make_figures.py
├── figures/             # generated figures (vector PDF + 600-dpi PNG)
└── sim/
    ├── load.js          # loads ../js/physics and the DOM-free app helpers into Node
    ├── common.js        # the paper's stack, (HL)^3H | L G_A L G_B | H(LH)^10, and shared helpers
    ├── revcheck2.js     # main driver: gate sweep, angle, thickness, doping and loss studies
    ├── field.js         # field-based absorption cross-check at critical coupling
    ├── ang20.js         # absorption at 20° incidence
    ├── rc_*.json        # results written by the drivers above
    ├── misc_*.json      # results for the supplement tables and Fig. S1
    └── table3_*.json    # linewidth (CMT) comparison for Fig. 2(c)
```

## Reproducing the results

Requirements: [Node.js](https://nodejs.org) 18 or newer, and Python 3 with `numpy` and `matplotlib`.

**1. Run the simulations** (from `JOSA B/sim/`). Each stage writes `rc_<stage>.json`:

```bash
node revcheck2.js base      # critical-coupling bias, on/off states and contrast
node revcheck2.js sweep     # absorption vs. gate voltage, 0–180 V
node revcheck2.js spectra   # absorption spectra (Fig. 1b) and stopband (Fig. 1c)
node revcheck2.js angle     # angle of incidence, s and p
node revcheck2.js thickA    # defect-layer thickness error at fixed bias
node revcheck2.js thickB -0.5,0.5   # thickness error at the best bias (comma-separated %)
node revcheck2.js dop 1e12  # residual doping n0 (cm^-2)
node revcheck2.js loss 1e-3,0  # absorption in the mirror layers (k of L,H)
node revcheck2.js eps39     # stronger screening, eps_g = 3.9
node revcheck2.js drude     # Drude-only loss model
node revcheck2.js gbroad    # Gamma-broadened interband edge
node field.js               # field cross-check  -> rc_field.json
node ang20.js               # 20° incidence      -> rc_ang20.json
```

The `.json` results used in the paper are already committed, so this step is optional.

**2. Draw the figures** (from `JOSA B/`):

```bash
pip install -r requirements.txt
python make_figures.py sim figures
```

| File | Content |
|---|---|
| `fig1_device_spectra` | Field profile in the stack, absorption spectra at 0 / 62.3 / 180 V, stopband reflectance |
| `fig2_gate_sweep` | A, R, T vs. gate voltage (linear and log); coupled-mode-theory check |
| `fig3_operating_tolerances` | Fixed vs. tracked wavelength, angle, thickness and residual-doping tolerances |
| `fig4_transmission_switch` | Transmission-mode design (Supplement 1, Fig. S1) |

## Model in brief

- Mirrors: TiO₂ (n = 2.4) / SiO₂ (n = 1.45) quarter-wave layers at λ = 3 µm, on glass.
- Graphene: zero-thickness sheets with Kubo conductivity at 300 K. Sheet A sits at the field antinode; sheet B is the gate electrode at the adjacent node.
- Gate: the SiO₂ defect half is the gate oxide; the model includes quantum capacitance and a charged-impurity scattering rate (n_imp = 10¹¹ cm⁻²).
- Critical coupling is reached at V_g = 62.3 V, with A = 0.9987 at λ_on = 3001.7 nm.
