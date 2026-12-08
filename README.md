# MobileRUA Project Webpage

Static academic project webpage for **MobileRUA: An Agent Framework for Household Mobile Manipulation**.

## Local Preview (with Embedded Rollout Traces)

Both benchmarks' H.264 `200 kbps` head-camera rollout streams live outside git in `/mnt/workspace/private/ztsong/MobileRUA-Dataset/web_traces/` so the webpage repository stays lightweight while remaining compatible with Hugging Face Hub URLs when deployed publicly.

Run Caddy from `/tmp/mobilerua-preview.Caddyfile` (mounting `/traces/*` to `MobileRUA-Dataset/web_traces/`) or serve both roots together, then open `http://127.0.0.1:18086/`:

```caddy
:18086 {
    handle_path /traces/* {
        root * /mnt/workspace/private/ztsong/MobileRUA-Dataset/web_traces
        file_server
    }
    handle {
        root * /mnt/workspace/private/ztsong/OmniRUA/project-page
        encode gzip
        file_server
    }
}
```

When served from `*.github.io`, `assets/js/traces.js` automatically resolves trace streams from `https://huggingface.co/datasets/MobileRUA/MobileRUA-Dataset/resolve/main/web_traces/`.

## Repository Layout

- `index.html` — Main semantic HTML page (EN / 中文 bilingual toggle, institution logos, hero video, chapter bar starting with `Introduction`, method cards, embedded Astra-style rollout explorer + video modal, interactive BEHAVIOR-1K & RobotAgentBench charts/tables, BibTeX).
- `assets/css/style.css` — Responsive stylesheet styled after GroundingPI's editorial cadence (`#1E3A4C`, `#2C7BE5`, `#1F6E8C`, `#E9912C`, `#C85A32`), institution logo lockups, and embedded Astra-style `.trace-*` / `#trace-viewer` styling.
- `assets/js/app.js` — Hero video controller, sticky chapter observer, scroll progress bar, lightbox dialogs, and BibTeX copy.
- `assets/js/traces.js` — Embedded paginated rollout explorer for BEHAVIOR-1K (`100` episodes, `T00–T19` pages of `20`) and RobotAgentBench (`100` episodes, `EP001–EP020` pages of `20`, 5 dimensions), hover timelapse previews, speed-controlled head-camera player modal, and dual local/Hugging Face media resolver.
- `assets/js/charts.js` — Renders interactive RobotAgentBench 5-axis SVG radar, 21-system leaderboard, 100-task BEHAVIOR-1K explorer, backbone scaling, component ablations, and efficiency stats from `assets/data/benchmarks.json`.
- `assets/js/i18n.js` — Client-side EN / 中文 switcher.
- `assets/data/benchmarks.json` — All structured benchmark tables, 100 BEHAVIOR-1K task rows, 37 paired RobotAgentBench tasks, and ablation numbers.
- `assets/data/traces.json` — Index metadata, episode settings, prompts, metrics, and relative video/poster paths for all 200 rollout traces.
- `assets/institutions/` — Institution logo assets (`pku.webp`, `tsinghua.webp`, `hku.svg`, `hkust-gz.webp`).
- `assets/figures/` — Web-optimized WebP renders of `hero.pdf`, `framework.pdf`, and prompt illustrations.
- `assets/traces/posters/` — WebP poster thumbnails (`b1k/`, `rab/`) for the 200 rollout cards.
- `assets/videos/` — H.264 `yuv420p` (`+faststart`) web transcodes and WebP posters for the hero wall and 1080p full demo (`mobilerua_demo_1080p.mp4`).
- `.github/workflows/deploy-pages.yml` — Ready-to-use GitHub Actions Pages workflow (currently `workflow_dispatch` only while the repository is private).

## Uploading Rollout Streams to Hugging Face Hub

Before publishing the GitHub Pages site publicly, upload the transcoded `web_traces/` directory so public `*.github.io` visitors load the 200 kbps head-camera videos directly from Hugging Face:

```bash
hf upload MobileRUA/MobileRUA-Dataset /mnt/workspace/private/ztsong/MobileRUA-Dataset/web_traces web_traces --repo-type dataset
```

## Updating Ablation or Draft Numbers

All benchmark tables and charts read from [`assets/data/benchmarks.json`](assets/data/benchmarks.json). To update the BEHAVIOR-1K `T00–T19` ablation measurements (`ablation_b1k`), arXiv links, or author notes before public release, edit `assets/data/benchmarks.json` and `index.html`.

## Publishing Publicly via GitHub Pages Later

This repository is intentionally kept **private** during internal review. When ready to publish:

1. Upload `MobileRUA-Dataset/web_traces/` to `MobileRUA/MobileRUA-Dataset` (`web_traces/`).
2. Switch repository visibility to public:
   ```bash
   gh repo edit kaname-madoka18/mobilerua-page --visibility public --accept-visibility-change-consequences
   ```
3. In `.github/workflows/deploy-pages.yml`, optionally uncomment the `push: branches: [main]` trigger.
4. Enable GitHub Pages with source `GitHub Actions` (Settings → Pages → Build and deployment → GitHub Actions) and trigger the workflow.
