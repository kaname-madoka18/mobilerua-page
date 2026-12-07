# MobileRUA Project Webpage

Static academic project webpage for **MobileRUA: An Agent Framework for Household Mobile Manipulation**.

## Local Preview

Run any static HTTP server from the repository root (note: opening `index.html` via `file://` restricts `fetch('assets/data/benchmarks.json')`):

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/` in a browser.

## Repository Layout

- `index.html` — Main semantic HTML page (EN / 中文 bilingual toggle, hero video, chapter bar, method cards, 7 trajectory filmstrips, interactive B1K & RAB charts/tables, BibTeX).
- `assets/css/style.css` — Responsive stylesheet styled after GroundingPI's editorial cadence using MobileRUA brand colors (`#1E3A4C`, `#2C7BE5`, `#1F6E8C`, `#E9912C`, `#C85A32`).
- `assets/js/app.js` — Hero video controller, sticky chapter observer, scroll progress bar, lightbox dialogs, and BibTeX copy.
- `assets/js/charts.js` — Renders interactive RAB 5-axis SVG radar, 21-system RAB leaderboard, 100-task B1K explorer, backbone scaling, component ablations, efficiency stats, and trajectory filters from `assets/data/benchmarks.json`.
- `assets/js/i18n.js` — Client-side EN / 中文 switcher.
- `assets/data/benchmarks.json` — All structured benchmark tables, 100 B1K task rows, 37 paired RAB tasks, ablation numbers, and trajectory metadata.
- `assets/figures/` & `assets/trajectories/` — Web-optimized WebP renders of `hero.pdf`, `framework.pdf`, `trajectories.pdf`, prompt illustrations, and the 42 uncropped trajectory frames.
- `assets/videos/` — H.264 `yuv420p` (`+faststart`) web transcodes and WebP posters for the hero wall, 1080p full demo (`mobilerua_demo_1080p.mp4`), T14 closed-loop deep dive, and T03 door switching clip.
- `.github/workflows/deploy-pages.yml` — Ready-to-use GitHub Actions Pages workflow (currently `workflow_dispatch` only while the repository is private).

## Updating Ablation or Draft Numbers

All benchmark tables and charts read from [`assets/data/benchmarks.json`](assets/data/benchmarks.json). To update the B1K `T00–T19` ablation measurements (`ablation_b1k`), arXiv links, or author notes before public release, edit `assets/data/benchmarks.json` and `index.html`.

## Publishing Publicly via GitHub Pages Later

This repository is intentionally kept **private** during internal review. When ready to publish:

1. Switch repository visibility to public:
   ```bash
   gh repo edit kaname-madoka18/mobilerua-page --visibility public --accept-visibility-change-consequences
   ```
2. In `.github/workflows/deploy-pages.yml`, optionally uncomment the `push: branches: [main]` trigger.
3. Enable GitHub Pages with source `GitHub Actions` (Settings → Pages → Build and deployment → GitHub Actions) and trigger the workflow.
