# Functional Grasp Transfer Across Heterogeneous Hands via Object-Centric Geometric Constraints

Static companion website for anonymous peer review.

## Contents

- `index.html`, `styles.css`, `site.js`, `explorer.js`: Zero-build static project site for GitHub Pages.
- `assets/video/`: 34 s silent hero reel, 60 s narrated teaser (+ WebVTT captions), and 186 s full narrated showcase (+ WebVTT captions).
- `assets/clips/` and `assets/data/explorer-telemetry.json`: Synchronized simulation clips and per-frame telemetry for the interactive 4-scenario explorer.
- `assets/hardware/` and `assets/data/force-telemetry-2743.json`: Physical ROCOS dual-arm bench demonstrations (Inspire RH56E2 & LinkerHand L20) and 50 Hz force-closure telemetry.
- `assets/figures/`: Method architecture overview, benchmark summary slide, and master video contact sheet.

## Local Preview

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
