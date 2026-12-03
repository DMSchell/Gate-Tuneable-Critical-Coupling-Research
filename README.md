# Gate-Tunable Critical Coupling in a Graphene–Bragg Microcavity

A browser-based transfer-matrix simulator for one-dimensional photonic crystals with embedded, electrically gated graphene sheets, together with the code and data behind the paper:

> D. Schell, *"Gate-tunable critical coupling and absorption switching in an all-dielectric graphene–Bragg microcavity,"* submitted to the Journal of the Optical Society of America B (2026).

The paper's device places a graphene sheet at the field antinode of a TiO₂/SiO₂ Bragg microcavity at λ = 3 µm, with a second graphene sheet at the neighbouring field node acting as the gate electrode. Changing the gate voltage changes the graphene's loss, which moves the cavity into and out of critical coupling:

| | Value |
|---|---|
| Peak absorption | **A = 0.9987** at V_g = 62.3 V, λ_on = 3001.7 nm |
| On/off absorption contrast (fixed wavelength) | **6.06** over a 117.7 V swing |
| Reflection extinction ratio | **≈ 57 dB** (R = 1.8 × 10⁻⁶ → 0.833) |

![Field profile and absorption spectra (paper Fig. 1)](JOSA%20B/figures/fig1_device_spectra.png)

---

## Quick start

No installation or build step is needed. Open `index.html` in a browser, or serve the folder locally:

```bash
python -m http.server 8000
```

then go to <http://localhost:8000>.

## What the simulator does

**Build a stack.** Add dielectric layers and graphene sheets in any order. Set the refractive indices of the incident medium and the substrate, the angle of incidence, and the polarization (s/TE or p/TM).

**Calculate.** Plot reflectance, transmittance and absorptance spectra, and draw a beam diagram at the probe wavelength.

**Gate-voltage sweep.** Sweep V_g at a fixed probe wavelength, or find the resonance again at each bias. Inspect any single bias point.

**Reproduce the paper's figures in the browser:**
- field profile through the stack (Fig. 1a)
- absorption spectra at several gate voltages (Fig. 1b)
- coupled-mode-theory check (Fig. 2c)
- fixed versus re-located wavelength (Fig. 3a)
- angle of incidence (Fig. 3b)
- defect-layer thickness error (Fig. 3c)
- residual doping (Fig. 3d)

**Presets:**

| Preset | Description |
|---|---|
| Critical coupling — paired gate | The paper's device: (HL)³H \| L·G_A·L·G_B \| H(LH)¹⁰ at 3 µm |
| Absorption/transmission switching mirror | Asymmetric Bragg cavity that trades absorption for transmission (Supplement Fig. S1) |
| Solo graphene, 10 K / room temperature | A single freestanding sheet; raise V_g to watch Pauli blocking |

## Physics model

- **Transfer matrices** in the e^(−iωt) convention, following Byrnes. Both polarizations and oblique incidence are supported.
- **Graphene** is treated as a zero-thickness conducting interface: tangential E is continuous, and tangential H jumps by σE. The sheet has no thickness to choose.
- **Conductivity** is the Kubo form (Falkovsky), with intraband (Drude) and thermally broadened interband terms at a finite temperature.
- **Gating** is by a pair of graphene sheets acting as the two plates of a capacitor. The model includes the geometric oxide capacitance, quantum capacitance, residual doping and finite-temperature carrier statistics.
- **Scattering rate** comes from a charged-impurity model, so it depends on the Fermi level.
- **Absorption cross-check:** absorption from 1 − R − T is compared with absorption computed independently from the local field at the sheet.

### Validation

The app includes a suite of 16 checks. Run `runGrapheneValidation()` in the browser's developer console. The checks cover an independent Python solver, the exact freestanding-sheet absorbance, the closed-form limits of the conductivity, a thin-film equivalent of the sheet, passivity, quantum capacitance, and Hanson's closed-form single-sheet amplitudes.

## Repository layout

```
├── index.html, style.css     the app
├── js/
│   ├── physics/              solver: complex arithmetic, TMM, Kubo conductivity, gate electrostatics
│   ├── app/                  interface, presets, plots, validation suite
│   └── paper-figures/        in-browser versions of the paper's figure panels
└── JOSA B/                   scripts and data that reproduce every number and figure in the paper
    ├── sim/                  Node.js drivers and their .json results
    ├── make_figures.py       draws Figures 1–4
    └── figures/              vector PDF and PNG figures
```

## Reproducing the paper

The simulation scripts load the solver in `js/physics/` unchanged into Node.js, so the paper's numbers come from the same code that runs in the app. You need Node.js 18 or newer, and Python 3 with `numpy` and `matplotlib`.

```bash
cd "JOSA B/sim"
node revcheck2.js base          # critical-coupling bias and on/off states
node revcheck2.js sweep         # absorption vs. gate voltage
cd ..
pip install -r requirements.txt
python make_figures.py sim figures
```

The full list of simulation stages is in the [`JOSA B` README](JOSA%20B/README.md). The results used in the paper are already in the repository, so the figures can be drawn without rerunning any simulations.

## Citation

If you use this code, please cite the paper. Full citation details will be added when it is published.

```bibtex
@misc{schell_graphene_cc,
  author = {David Schell},
  title  = {Gate-tunable critical coupling and absorption switching in an all-dielectric graphene--{Bragg} microcavity},
  note   = {Submitted to J. Opt. Soc. Am. B},
  year   = {2026},
  url    = {https://github.com/DMSchell/Gate-Tuneable-Critical-Coupling-Research}
}
```
