(() => {
  'use strict';

  const PAGE_SIZE = 20;
  const SPEEDS = [1, 2, 4, 8, 16];
  const B1K_RANGES = [
    { label: 'T00–T19', start: 0, end: 20 },
    { label: 'T20–T39', start: 20, end: 40 },
    { label: 'T40–T59', start: 40, end: 60 },
    { label: 'T60–T79', start: 60, end: 80 },
    { label: 'T80–T99', start: 80, end: 100 },
  ];
  const RAB_RANGES = [
    { label: 'EP001–EP020', start: 0, end: 20 },
    { label: 'EP021–EP040', start: 20, end: 40 },
    { label: 'EP041–EP060', start: 40, end: 60 },
    { label: 'EP061–EP080', start: 60, end: 80 },
    { label: 'EP081–EP100', start: 80, end: 100 },
  ];
  const DIMENSIONS = ['all', 'Discovery', 'Manipulation', 'Reasoning', 'Recovery', 'Robustness'];

  let TRACES = null;
  let bench = 'behavior1k';
  let pageIdx = 0;
  let outcomeFilter = 'all';
  let dimFilter = 'all';
  let searchQuery = '';
  let filteredList = [];
  let visibleList = [];
  let viewerIndex = -1;
  let viewerSpeed = 2;
  let stopActivePreview = () => {};
  const promptTextCache = new Map();
  let promptLoadSeq = 0;

  const $ = id => document.getElementById(id);
  const lang = () => (window.getMobileRUALang ? window.getMobileRUALang() : 'en');
  const isZh = () => lang() === 'zh';

  function fetchTextCached(url) {
    if (promptTextCache.has(url)) return promptTextCache.get(url);
    const p = fetch(url)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .catch(err => {
        promptTextCache.delete(url);
        throw err;
      });
    promptTextCache.set(url, p);
    return p;
  }

  async function loadInitialPrompt(benchKey, ep) {
    if (!ep.prompt_file) return ep.prompt || '';
    const assets = (TRACES[benchKey] && TRACES[benchKey].prompt_assets) || {};
    if (benchKey === 'behavior1k') {
      const [policy, turn1] = await Promise.all([
        assets.policy ? fetchTextCached(assets.policy) : Promise.resolve(''),
        fetchTextCached(ep.prompt_file),
      ]);
      return `=== System / Policy Instructions ===\n${policy.trimEnd()}\n\n=== Initial Query (Turn 1) ===\n${turn1.trimEnd()}`;
    }
    const [instructions, skill, rawJson] = await Promise.all([
      assets.instructions ? fetchTextCached(assets.instructions) : Promise.resolve(''),
      assets.skill ? fetchTextCached(assets.skill) : Promise.resolve(''),
      fetchTextCached(ep.prompt_file),
    ]);
    const payload = JSON.parse(rawJson);
    const policyBlock = `${instructions.trimEnd()}\n\n本回合固定公开任务资料：\n任务原文：${payload.instruction ?? ''}\n完整公开 context：${payload.context ?? ''}\n通用技能全文：\n${skill.trimEnd()}`;
    return `=== System / Policy Instructions ===\n${policyBlock}\n\n=== Initial Query (Turn 1) ===\n${(payload.turn1_prompt ?? '').trimEnd()}`;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveMediaBase() {
    const params = new URLSearchParams(location.search);
    if (params.get('trace_media')) return params.get('trace_media');
    const sec = $('trajectories');
    const attr = sec && sec.dataset.traceMediaBase;
    if (attr && attr !== 'auto') return attr;
    return 'traces/';
  }

  const MEDIA_BASE = resolveMediaBase();

  function formatDuration(s) {
    if (!Number.isFinite(s) || s <= 0) return '0s';
    return s >= 60
      ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s`
      : `${Math.round(s)}s`;
  }

  function bandClass(ep) {
    if (ep.success || ep.score >= 0.999) return 'q-full';
    if (ep.score > 0) return 'q-mid';
    return 'q-zero';
  }

  function scoreBadge(ep) {
    if (bench === 'behavior1k') return `Q ${ep.score.toFixed(ep.score % 1 ? 2 : 1)}`;
    return `${ep.score_pct.toFixed(0)}%`;
  }

  function getFilteredEpisodes() {
    const eps = TRACES[bench].episodes;
    const q = searchQuery.trim().toLowerCase().replace(/\s+/g, '_');
    return eps.filter(ep => {
      if (outcomeFilter === 'success' && !ep.success) return false;
      if (outcomeFilter === 'partial' && (ep.success || ep.score <= 0)) return false;
      if (outcomeFilter === 'zero' && ep.score > 0) return false;
      if (bench === 'robotagentbench' && dimFilter !== 'all' && ep.dimension !== dimFilter) return false;
      if (q) {
        const hay = `${ep.id} ${ep.task_name} ${ep.display_name} ${ep.dimension || ''}`.toLowerCase();
        if (!hay.includes(q) && !hay.includes(q.replace(/_/g, ' '))) return false;
      }
      return true;
    });
  }

  function renderSidebar() {
    const benchHost = $('trace-bench-tabs');
    const pageHost = $('trace-page-tabs');
    const outcomeHost = $('trace-outcome-filters');
    const dimWrap = $('trace-dim-wrap');
    const dimHost = $('trace-dim-filters');

    if (benchHost) {
      benchHost.innerHTML = [
        { key: 'behavior1k', label: 'BEHAVIOR-1K', count: TRACES.behavior1k.episodes.length },
        { key: 'robotagentbench', label: 'RobotAgentBench', count: TRACES.robotagentbench.episodes.length },
      ].map(b => `<button type="button" class="trace-tab" data-trace-bench="${b.key}" aria-pressed="${bench === b.key}">
        <span>${esc(b.label)}</span>
        <span class="tab-count">${b.count}</span>
      </button>`).join('');

      benchHost.querySelectorAll('.trace-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          bench = btn.dataset.traceBench;
          pageIdx = 0;
          dimFilter = 'all';
          renderAll();
        });
      });
    }

    const filtered = getFilteredEpisodes();
    const isUnfiltered = outcomeFilter === 'all' && (bench === 'behavior1k' || dimFilter === 'all') && !searchQuery.trim();
    const ranges = bench === 'behavior1k' ? B1K_RANGES : RAB_RANGES;
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (pageIdx >= totalPages) pageIdx = 0;

    if (pageHost) {
      if (isUnfiltered) {
        pageHost.innerHTML = ranges.map((r, idx) => `<button type="button" class="trace-tab" data-trace-page="${idx}" aria-pressed="${pageIdx === idx}">
          <span>${esc(r.label)}</span>
          <span class="tab-count">${r.end - r.start}</span>
        </button>`).join('');
      } else {
        pageHost.innerHTML = Array.from({ length: totalPages }, (_, idx) => {
          const s = idx * PAGE_SIZE + 1;
          const e = Math.min(filtered.length, (idx + 1) * PAGE_SIZE);
          return `<button type="button" class="trace-tab" data-trace-page="${idx}" aria-pressed="${pageIdx === idx}">
            <span>${isZh() ? `第 ${idx + 1} 页` : `Page ${idx + 1}`} (${s}–${e})</span>
            <span class="tab-count">${e - s + 1}</span>
          </button>`;
        }).join('');
      }
      pageHost.querySelectorAll('.trace-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          pageIdx = Number(btn.dataset.tracePage);
          renderMain();
          renderSidebar();
        });
      });
    }

    if (outcomeHost) {
      const counts = {
        all: TRACES[bench].episodes.length,
        success: TRACES[bench].episodes.filter(e => e.success).length,
        partial: TRACES[bench].episodes.filter(e => !e.success && e.score > 0).length,
        zero: TRACES[bench].episodes.filter(e => e.score === 0).length,
      };
      const defs = [
        { k: 'all', en: `All (${counts.all})`, zh: `全部 (${counts.all})` },
        { k: 'success', en: `Success (${counts.success})`, zh: `成功 (${counts.success})` },
        { k: 'partial', en: `Partial (${counts.partial})`, zh: `部分 (${counts.partial})` },
        { k: 'zero', en: `Zero (${counts.zero})`, zh: `零分 (${counts.zero})` },
      ];
      outcomeHost.innerHTML = defs.map(d =>
        `<button type="button" class="trace-mini-pill" data-outcome="${d.k}" aria-pressed="${outcomeFilter === d.k}">${esc(isZh() ? d.zh : d.en)}</button>`
      ).join('');
      outcomeHost.querySelectorAll('.trace-mini-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          outcomeFilter = btn.dataset.outcome;
          pageIdx = 0;
          renderAll();
        });
      });
    }

    if (dimWrap && dimHost) {
      dimWrap.hidden = bench !== 'robotagentbench';
      if (bench === 'robotagentbench') {
        dimHost.innerHTML = DIMENSIONS.map(dim => {
          const label = dim === 'all' ? (isZh() ? '全部维度' : 'All Dimensions') : dim;
          return `<button type="button" class="trace-mini-pill" data-dim="${dim}" aria-pressed="${dimFilter === dim}">${esc(label)}</button>`;
        }).join('');
        dimHost.querySelectorAll('.trace-mini-pill').forEach(btn => {
          btn.addEventListener('click', () => {
            dimFilter = btn.dataset.dim;
            pageIdx = 0;
            renderAll();
          });
        });
      }
    }
  }

  function renderMain() {
    stopActivePreview();
    const data = TRACES[bench];
    const sum = data.summary;
    const isRab = bench === 'robotagentbench';

    const statsHost = $('trace-stats');
    if (statsHost) {
      const cells = isRab
        ? [
            ['is-key', sum.mean_score_5d.toFixed(2), isZh() ? '五维均分' : '5D average'],
            ['', String(sum.episodes), isZh() ? '总回合数' : 'episodes'],
            ['', String(sum.full_success), isZh() ? '完整成功' : 'full success'],
            ['', String(sum.partial), isZh() ? '部分得分' : 'partial score'],
          ]
        : [
            ['is-key', sum.mean_score.toFixed(4), isZh() ? '平均 Q-score' : 'mean Q-score'],
            ['', String(sum.episodes), isZh() ? '全部任务' : 'tasks'],
            ['', String(sum.full_success), isZh() ? '完整成功' : 'full success'],
            ['', String(sum.partial), isZh() ? '部分得分' : 'partial score'],
          ];
      statsHost.innerHTML = cells.map(([cls, b, span]) =>
        `<div class="trace-stat ${cls}"><b>${esc(b)}</b><span>${esc(span)}</span></div>`
      ).join('');
    }

    filteredList = getFilteredEpisodes();
    const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
    if (pageIdx >= totalPages) pageIdx = 0;
    const start = pageIdx * PAGE_SIZE;
    visibleList = filteredList.slice(start, start + PAGE_SIZE);

    const infoHost = $('trace-grid-info');
    if (infoHost) {
      if (filteredList.length === 0) {
        infoHost.textContent = isZh() ? '无匹配回合' : '0 matching rollouts';
      } else {
        const end = start + visibleList.length;
        infoHost.textContent = isZh()
          ? `当前展示 ${data.label} 第 ${start + 1}–${end} 条（共筛选出 ${filteredList.length} / ${data.episodes.length} 条 · 悬停预览，点击查看详情）`
          : `Showing ${data.label} ${start + 1}–${end} of ${filteredList.length} matching rollouts · Hover for 200 kbps timelapse, click to inspect`;
      }
    }

    const grid = $('trace-grid');
    const empty = $('trace-empty');
    if (grid) {
      grid.innerHTML = visibleList.map((ep, i) => {
        const meta = isRab
          ? `${ep.dimension} · ${ep.score_raw} · ${formatDuration(ep.duration_s)}`
          : `${ep.steps.toLocaleString()} steps · ${formatDuration(ep.duration_s)}`;
        const pctWidth = isRab
          ? Math.min(100, ep.score_pct || 0)
          : Math.min(100, (ep.score || 0) * 100);
        return `<button type="button" class="trace-tile${isRab ? ' is-rab' : ''}" data-vis-idx="${i}" aria-label="${esc(ep.id)} ${esc(ep.display_name)}">
          <div class="media">
            <img loading="lazy" decoding="async" width="${isRab ? 640 : 480}" height="${isRab ? 400 : 480}" src="${esc(ep.poster)}" alt="">
            <span class="tid">${esc(ep.id)}</span>
            <span class="q ${bandClass(ep)}">${esc(scoreBadge(ep))}</span>
            <span class="bar" style="width:${pctWidth.toFixed(1)}%"></span>
          </div>
          <div class="body">
            <h4>${esc(ep.display_name)}</h4>
            <div class="meta">${esc(meta)}</div>
          </div>
        </button>`;
      }).join('');
    }
    if (empty) empty.hidden = visibleList.length > 0;

    const pager = $('trace-pager');
    if (pager) {
      const prevDis = pageIdx <= 0 ? 'disabled' : '';
      const nextDis = pageIdx >= totalPages - 1 ? 'disabled' : '';
      pager.innerHTML = `
        <button type="button" class="filter-pill" id="trace-prev-btn" ${prevDis}>${isZh() ? '← 上一页' : '← Previous 20'}</button>
        <span class="trace-pager-info">${isZh() ? `第 ${pageIdx + 1} / ${totalPages} 页` : `Page ${pageIdx + 1} of ${totalPages}`}</span>
        <button type="button" class="filter-pill" id="trace-next-btn" ${nextDis}>${isZh() ? '下一页 →' : 'Next 20 →'}</button>
      `;
      const prevBtn = $('trace-prev-btn');
      const nextBtn = $('trace-next-btn');
      if (prevBtn) prevBtn.addEventListener('click', () => { if (pageIdx > 0) { pageIdx--; renderAll(); } });
      if (nextBtn) nextBtn.addEventListener('click', () => { if (pageIdx < totalPages - 1) { pageIdx++; renderAll(); } });
    }

    const dl = $('trace-settings-dl');
    if (dl) {
      dl.innerHTML = Object.entries(data.settings)
        .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
        .join('');
    }
  }

  function wireGridHoverAndClick() {
    const grid = $('trace-grid');
    if (!grid) return;

    let activePreviewTile = null;
    let hoverTimer = null;
    let lastScrollAt = 0;

    const clearHoverTimer = () => {
      if (hoverTimer !== null) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
    };

    const stopPreview = tile => {
      if (!tile) return;
      if (tile === activePreviewTile) activePreviewTile = null;
      const v = tile.querySelector('video');
      if (v) {
        v.pause();
        v.removeAttribute('src');
        v.load();
        v.remove();
        tile.classList.remove('playing');
      }
    };

    stopActivePreview = () => {
      clearHoverTimer();
      if (activePreviewTile) stopPreview(activePreviewTile);
    };

    const startPreview = tile => {
      if (!tile || !tile.isConnected || tile.querySelector('video')) return;
      if (activePreviewTile && activePreviewTile !== tile) stopPreview(activePreviewTile);
      const ep = visibleList[Number(tile.dataset.visIdx)];
      if (!ep) return;
      activePreviewTile = tile;
      const v = document.createElement('video');
      Object.assign(v, {
        muted: true,
        loop: true,
        playsInline: true,
        preload: 'metadata',
        src: MEDIA_BASE + ep.preview,
      });
      v.addEventListener('playing', () => tile.classList.add('playing'));
      const media = tile.querySelector('.media');
      media.insertBefore(v, media.querySelector('.tid'));
      v.play().catch(() => {});
    };

    const schedulePreview = tile => {
      if (!tile || tile === activePreviewTile) return;
      if (performance.now() - lastScrollAt < 220) return;
      clearHoverTimer();
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        startPreview(tile);
      }, 220);
    };

    window.addEventListener('scroll', () => {
      lastScrollAt = performance.now();
      clearHoverTimer();
    }, { passive: true });

    grid.addEventListener('mouseover', ev => schedulePreview(ev.target.closest('.trace-tile')));
    grid.addEventListener('mouseout', ev => {
      const t = ev.target.closest('.trace-tile');
      if (t && !t.contains(ev.relatedTarget)) {
        clearHoverTimer();
        stopPreview(t);
      }
    });
    grid.addEventListener('focusin', ev => schedulePreview(ev.target.closest('.trace-tile')));
    grid.addEventListener('focusout', ev => {
      clearHoverTimer();
      stopPreview(ev.target.closest('.trace-tile'));
    });
    grid.addEventListener('click', ev => {
      const t = ev.target.closest('.trace-tile');
      if (!t) return;
      clearHoverTimer();
      stopPreview(t);
      const ep = visibleList[Number(t.dataset.visIdx)];
      if (ep) openEpisode(ep);
    });
  }

  function setSpeed(x) {
    viewerSpeed = x;
    const video = $('tv-video');
    if (video) video.playbackRate = x;
    const host = $('tv-speed');
    if (host) {
      host.querySelectorAll('button').forEach(b => b.classList.toggle('on', Number(b.dataset.x) === x));
    }
  }

  function openEpisode(ep) {
    stopActivePreview();
    const dlg = $('trace-viewer');
    const video = $('tv-video');
    if (!dlg || !video) return;

    const list = filteredList.length ? filteredList : TRACES[bench].episodes;
    viewerIndex = list.findIndex(e => e.id === ep.id);
    if (viewerIndex < 0) viewerIndex = 0;

    const isRab = bench === 'robotagentbench';
    $('tv-id').textContent = isRab
      ? `${ep.id} · RobotAgentBench · ${ep.dimension}`
      : `${ep.id} · BEHAVIOR-1K · ${ep.task_name}`;
    $('tv-title').textContent = ep.display_name;

    video.classList.toggle('is-rab', isRab);
    video.poster = ep.poster;
    video.src = MEDIA_BASE + ep.video;

    const defaultSpeed = isRab ? (ep.duration_s > 60 ? 2 : 1) : (ep.duration_s > 120 ? 4 : 2);
    setSpeed(defaultSpeed);
    video.play().catch(() => {});

    const dlLink = $('tv-download');
    if (dlLink) dlLink.href = `${ep.hf_trajectory_url}?download=true`;

    const metrics = isRab
      ? [
          [ep.score_raw, `${ep.score_pct.toFixed(1)}% (${ep.success ? 'Success' : 'Score'})`],
          [`${ep.turns}`, isZh() ? '决策轮数' : 'Decision turns'],
          [formatDuration(ep.duration_s), isZh() ? '仿真视频时长' : 'Head-cam duration'],
          [`${ep.steps.toLocaleString()}`, isZh() ? '物理执行步数' : 'Action steps'],
          [ep.termination_reason, isZh() ? '结束原因' : 'Termination'],
        ]
      : [
          [`Q ${ep.score.toFixed(3)}`, ep.success ? (isZh() ? '任务完整成功' : 'Task succeeded') : (isZh() ? '部分任务进度' : 'Native terminal Q')],
          [`${ep.steps.toLocaleString()}`, isZh() ? '物理仿真步数' : 'Physical steps'],
          [`${ep.turns} / ${ep.primitive_calls}`, isZh() ? '决策轮 / 原语调用' : 'Turns / primitive calls'],
          [formatDuration(ep.duration_s), isZh() ? '仿真视频时长' : 'Head-cam duration'],
          [ep.termination_reason, isZh() ? '结束原因' : 'Termination'],
        ];

    $('tv-metrics').innerHTML = metrics.map(([b, s]) =>
      `<div class="tv-metric"><b>${esc(b)}</b><span>${esc(s)}</span></div>`
    ).join('');
    const promptEl = $('tv-prompt');
    const seq = ++promptLoadSeq;
    const activeBench = bench;
    if (promptEl) {
      promptEl.textContent = isZh()
        ? '正在加载完整初始查询 Prompt...'
        : 'Loading complete initial query prompt...';
      promptEl.scrollTop = 0;
    }
    loadInitialPrompt(activeBench, ep)
      .then(fullPrompt => {
        if (seq !== promptLoadSeq || !promptEl) return;
        promptEl.textContent = fullPrompt;
        promptEl.scrollTop = 0;
      })
      .catch(err => {
        if (seq !== promptLoadSeq || !promptEl) return;
        console.error('Failed to load initial query prompt:', err);
        promptEl.textContent = isZh()
          ? '加载完整初始查询 Prompt 失败。'
          : 'Failed to load complete initial query prompt.';
      });
    $('tv-settings').innerHTML = Object.entries(TRACES[bench].settings)
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
      .join('');

    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  function closeViewer() {
    promptLoadSeq++;
    const dlg = $('trace-viewer');
    const video = $('tv-video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    if (dlg && dlg.open) dlg.close();
  }

  function wireViewer() {
    const dlg = $('trace-viewer');
    const video = $('tv-video');
    const speedHost = $('tv-speed');
    if (!dlg) return;

    if (speedHost) {
      speedHost.insertAdjacentHTML(
        'beforeend',
        SPEEDS.map(x => `<button type="button" data-x="${x}">${x}×</button>`).join('')
      );
      speedHost.addEventListener('click', ev => {
        if (ev.target.dataset.x) setSpeed(Number(ev.target.dataset.x));
      });
    }
    if (video) {
      video.addEventListener('loadedmetadata', () => { video.playbackRate = viewerSpeed; });
    }
    if ($('tv-close')) $('tv-close').addEventListener('click', closeViewer);
    dlg.addEventListener('click', ev => { if (ev.target === dlg) closeViewer(); });
    dlg.addEventListener('close', () => {
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    });

    const stepViewer = delta => {
      const list = filteredList.length ? filteredList : TRACES[bench].episodes;
      if (!list.length) return;
      viewerIndex = (viewerIndex + delta + list.length) % list.length;
      openEpisode(list[viewerIndex]);
    };
    if ($('tv-prev')) $('tv-prev').addEventListener('click', () => stepViewer(-1));
    if ($('tv-next')) $('tv-next').addEventListener('click', () => stepViewer(1));
    document.addEventListener('keydown', ev => {
      if (!dlg.open || ev.target.tagName === 'INPUT') return;
      if (ev.key === 'ArrowLeft') stepViewer(-1);
      if (ev.key === 'ArrowRight') stepViewer(1);
    });
    if ($('tv-copy')) {
      $('tv-copy').addEventListener('click', ev => {
        navigator.clipboard.writeText($('tv-prompt').textContent || '').then(() => {
          ev.target.textContent = isZh() ? '已复制' : 'Copied';
          setTimeout(() => { ev.target.textContent = isZh() ? '复制' : 'Copy'; }, 1500);
        }).catch(() => {});
      });
    }
  }

  function renderAll() {
    if (!TRACES) return;
    renderSidebar();
    renderMain();
  }

  fetch('assets/data/traces.json?v=2')
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(json => {
      TRACES = json;
      const searchInput = $('trace-search');
      if (searchInput) {
        searchInput.addEventListener('input', ev => {
          searchQuery = ev.target.value;
          pageIdx = 0;
          renderAll();
        });
      }
      wireGridHoverAndClick();
      wireViewer();
      renderAll();
      window.addEventListener('mobilerua:langchange', renderAll);
    })
    .catch(err => {
      console.error('Failed to load traces.json:', err);
    });
})();
