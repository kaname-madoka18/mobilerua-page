# MobileRUA Project Webpage

Static academic project webpage for **MobileRUA: An Agent Framework for Household Mobile Manipulation**.

- **Public GitHub Pages**: `https://kaname-madoka18.github.io/mobilerua-page/`
- **Trace Media Release**: `traces-media-20261208` on `kaname-madoka18/mobilerua-page`

## How Traces Are Hosted (Local Preview & GitHub Pages)

Both benchmarks' `200 kbps` H.264 head-camera streams (`100` BEHAVIOR-1K + `100` RobotAgentBench videos & hover previews, `870M` total) stay outside git history so the repository remains lightweight (`49M`).

- **Public GitHub Pages** (`.github/workflows/deploy-pages.yml`): Before uploading the Pages artifact, [`scripts/restore-release-media.sh`](scripts/restore-release-media.sh) fetches the archives listed in [`scripts/traces-media.sha256`](scripts/traces-media.sha256) / [`scripts/release-media-manifest.json`](scripts/release-media-manifest.json) from Release `traces-media-20261208`, verifies their SHA-256 digests, and extracts them into `_site/traces/`. `assets/js/traces.js` resolves streams relative to `traces/` (`https://kaname-madoka18.github.io/mobilerua-page/traces/...`).
- **Local Preview**: Caddy serves `project-page/` on `:18086` and mounts `/traces/*` to `/mnt/workspace/private/ztsong/MobileRUA-Dataset/web_traces`:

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

## Repository Layout

- `index.html` — Main semantic HTML page (EN / 中文 bilingual toggle, institution logos, hero video, chapter bar starting with `Introduction`, method cards, embedded MobileRUA purple-green rollout explorer + video modal, interactive BEHAVIOR-1K & RobotAgentBench charts/tables, BibTeX).
- `assets/css/style.css` — Responsive stylesheet, institution logo lockups, and MobileRUA purple (`#6F3FA5`) & green (`#88BA2C`) Rollout Explorer (`#trajectories`, `#trace-viewer`).
- `assets/js/app.js` — Hero video controller, sticky chapter observer, scroll progress bar, lightbox dialogs, and BibTeX copy.
- `assets/js/traces.js` — Embedded paginated rollout explorer for BEHAVIOR-1K (`100` episodes, `T00–T19` pages of `20`) and RobotAgentBench (`100` episodes, `EP001–EP020` pages of `20`, 5 dimensions), hover timelapse previews, speed-controlled head-camera player modal, and relative `traces/` stream resolver.
- `assets/js/charts.js` — Renders interactive RobotAgentBench 5-axis SVG radar, 21-system leaderboard, 100-task BEHAVIOR-1K explorer, backbone scaling, component ablations, and efficiency stats from `assets/data/benchmarks.json`.
- `assets/js/i18n.js` — Client-side EN / 中文 switcher.
- `assets/data/benchmarks.json` — All structured benchmark tables, 100 BEHAVIOR-1K task rows, 37 paired RobotAgentBench tasks, and ablation numbers.
- `assets/data/traces.json` — Index metadata, episode settings, prompts, metrics, and relative video/poster paths for all 200 rollout traces.
- `scripts/` — Release archive manifest (`release-media-manifest.json`, `traces-media.sha256`) and [`restore-release-media.sh`](scripts/restore-release-media.sh).
- `.github/workflows/deploy-pages.yml` — Automated GitHub Actions Pages workflow restoring `traces/` from the public Release and deploying via `actions/deploy-pages@v4`.
