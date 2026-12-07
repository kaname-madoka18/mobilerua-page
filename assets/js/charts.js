(() => {
  'use strict';

  let DATA = null;
  let activeTrajFilter = 'all';
  let activeRadarHighlight = 'MobileRUA / GPT-6.2-sol';
  let b1kOverviewMetric = 'q';
  let ablationMetric = 'q';
  let rabSortKey = 'avg';
  let rabSortDir = 'desc';
  let rabParadigmFilter = 'all';
  let rabSearchQuery = '';
  let b1kFilter = 'all';
  let b1kSortKey = 'task_id';
  let b1kSortDir = 'asc';
  let b1kSearchQuery = '';

  const lang = () => (window.getMobileRUALang ? window.getMobileRUALang() : 'en');
  const isZh = () => lang() === 'zh';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 1. Demo Chapters
  function renderDemoChapters() {
    const bar = document.getElementById('demo-chapters');
    const video = document.getElementById('main-demo-video');
    if (!bar || !DATA) return;
    const chapters = DATA.demo_chapters || [];
    bar.innerHTML = chapters.map((ch, idx) => {
      const m = Math.floor(ch.time / 60);
      const s = Math.floor(ch.time % 60).toString().padStart(2, '0');
      const label = isZh() ? ch.title_zh : ch.title_en;
      return `<button type="button" class="chapter-chip${idx === 0 ? ' is-active' : ''}" data-seek="${ch.time}" data-end="${ch.end}">
        <span class="time-tag">${m}:${s}</span>
        <span>${esc(label)}</span>
      </button>`;
    }).join('');

    bar.querySelectorAll('.chapter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!video) return;
        if (!video.getAttribute('src') && video.dataset.src) {
          video.src = video.dataset.src;
        }
        const target = parseFloat(btn.dataset.seek);
        const seekAndPlay = () => {
          video.currentTime = target;
          video.play().catch(() => {});
        };
        if (video.readyState >= 1) seekAndPlay();
        else {
          video.addEventListener('loadedmetadata', seekAndPlay, { once: true });
          video.load();
        }
      });
    });

    if (video && !video.dataset.chaptersWired) {
      video.dataset.chaptersWired = '1';
      video.addEventListener('timeupdate', () => {
        const t = video.currentTime;
        bar.querySelectorAll('.chapter-chip').forEach(btn => {
          const s = parseFloat(btn.dataset.seek);
          const e = parseFloat(btn.dataset.end);
          btn.classList.toggle('is-active', t >= s && t < e);
        });
      });
    }
  }

  // 2. Trajectories Gallery
  function renderTrajectoryFilters() {
    const host = document.getElementById('traj-filters');
    if (!host || !DATA) return;
    const counts = { all: DATA.trajectories.length };
    DATA.trajectories.forEach(t => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    const defs = [
      { key: 'all', en: `All (${counts.all})`, zh: `全部 (${counts.all})` },
      { key: 'clearing', en: `Precondition Clearing (${counts.clearing || 0})`, zh: `前置清障 (${counts.clearing || 0})` },
      { key: 'transport', en: `Cross-Room Transport (${counts.transport || 0})`, zh: `跨房间搬运 (${counts.transport || 0})` },
      { key: 'door', en: `Articulated Door (${counts.door || 0})`, zh: `铰接门交互 (${counts.door || 0})` },
      { key: 'bimanual', en: `Bimanual & Tool Use (${counts.bimanual || 0})`, zh: `双臂与工具 (${counts.bimanual || 0})` }
    ];
    host.innerHTML = defs.map(d =>
      `<button type="button" class="filter-pill" data-traj-cat="${d.key}" aria-pressed="${activeTrajFilter === d.key}">${esc(isZh() ? d.zh : d.en)}</button>`
    ).join('');
    host.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTrajFilter = btn.dataset.trajCat;
        renderTrajectoryFilters();
        renderTrajectoryCards();
      });
    });
  }

  function renderTrajectoryCards() {
    const host = document.getElementById('trajectory-cards');
    if (!host || !DATA) return;
    const items = DATA.trajectories.filter(t => activeTrajFilter === 'all' || t.category === activeTrajFilter);
    host.innerHTML = items.map(t => {
      const title = isZh() ? t.title_zh : t.title_en;
      const desc = isZh() ? t.desc_zh : t.desc_en;
      const badgeText = t.success
        ? (isZh() ? '完整成功' : 'Success')
        : (isZh() ? '部分推进' : 'Partial');
      const framesHtml = t.frames.map((src, i) => {
        const step = t.steps[i];
        const stepLabel = isZh() ? `步 ${step}` : `Step ${step}`;
        const modalCap = `${t.id} (${t.task_name}) · ${stepLabel} — ${title}`;
        return `<button type="button" class="film-frame" data-frame-src="${esc(src)}" data-frame-cap="${esc(modalCap)}" aria-label="${esc(modalCap)}">
          <img src="${esc(src)}" alt="${esc(modalCap)}" width="540" height="540" loading="lazy" decoding="async">
          <span class="film-step">${esc(stepLabel)}</span>
        </button>`;
      }).join('');
      return `<article class="traj-card">
        <div class="traj-card-head">
          <div class="traj-title-wrap">
            <span class="task-id-pill">${esc(t.id)}</span>
            <h3>${esc(title)}</h3>
          </div>
          <div class="traj-score">
            <span>Q = ${t.q.toFixed(3)}</span>
            <span class="status-pill ${t.success ? 'is-ok' : 'is-partial'}">${esc(badgeText)}</span>
          </div>
        </div>
        <p class="traj-desc">${esc(desc)}</p>
        <div class="filmstrip">${framesHtml}</div>
      </article>`;
    }).join('');

    host.querySelectorAll('.film-frame').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.openFigureDialog) {
          window.openFigureDialog(btn.dataset.frameSrc, btn.dataset.frameCap, btn.dataset.frameCap);
        }
      });
    });
  }

  // 3. RAB 5-Axis SVG Radar
  function renderRabRadar() {
    const svg = document.getElementById('rab-radar');
    const legend = document.getElementById('rab-radar-legend');
    const tooltip = document.getElementById('rab-radar-tooltip');
    if (!svg || !legend || !DATA) return;

    const featured = [
      { name: 'MobileRUA / GPT-6.2-sol', color: '#2c7be5', width: 2.8, fillOpacity: 0.22 },
      { name: 'Codex / Astra 6.2', color: '#e9912c', width: 2.1, fillOpacity: 0.08 },
      { name: 'Claude Code / Fable 5.2', color: '#1f6e8c', width: 1.7, fillOpacity: 0.05 },
      { name: 'Codex + InternVLA-A1.5', color: '#7c3aed', width: 1.5, fillOpacity: 0.04 },
      { name: 'Antigravity CLI / Gemini 4 Carbon', color: '#059669', width: 1.5, fillOpacity: 0.04 },
      { name: 'π0.5', color: '#8b99a8', width: 1.5, fillOpacity: 0.04 }
    ];

    const axes = [
      { key: 'manip', en: 'Manipulation', zh: '精细操作' },
      { key: 'discov', en: 'Discovery', zh: '任务发现' },
      { key: 'reason', en: 'Reasoning', zh: '上下文推理' },
      { key: 'recov', en: 'Recovery', zh: '故障恢复' },
      { key: 'robust', en: 'Robustness', zh: '抗扰鲁棒' }
    ];

    const byName = new Map(DATA.rab_leaderboard.map(r => [r.name, r]));
    const cx = 230, cy = 220, R = 148;
    const ns = 'http://www.w3.org/2000/svg';
    const angleFor = idx => -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    const pt = (idx, val) => {
      const a = angleFor(idx);
      const r = (Math.max(0, Math.min(100, val)) / 100) * R;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };

    let parts = [];
    // Rings 20, 40, 60, 80, 100
    [20, 40, 60, 80, 100].forEach(ring => {
      const pts = axes.map((_, i) => pt(i, ring).map(v => v.toFixed(1)).join(',')).join(' ');
      parts.push(`<polygon points="${pts}" fill="none" stroke="#dce4ee" stroke-width="${ring === 100 ? 1.4 : 1}" />`);
      const [, ty] = pt(0, ring);
      parts.push(`<text x="${cx + 6}" y="${(ty + 12).toFixed(1)}" font-size="9.5" fill="#7c8b99">${ring}</text>`);
    });
    // Axis spokes & labels
    axes.forEach((ax, i) => {
      const [x2, y2] = pt(i, 100);
      const [lx, ly] = pt(i, i === 0 ? 114 : 121);
      const anchor = Math.abs(lx - cx) < 12 ? 'middle' : (lx > cx ? 'start' : 'end');
      parts.push(`<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#dce4ee" stroke-width="1" />`);
      parts.push(`<text x="${lx.toFixed(1)}" y="${(ly + (i === 0 ? -4 : 4)).toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="650" fill="#1e3a4c">${esc(isZh() ? ax.zh : ax.en)}</text>`);
    });

    // Model polygons (draw non-highlighted first, highlighted last)
    const ordered = [...featured].sort((a, b) => (a.name === activeRadarHighlight ? 1 : b.name === activeRadarHighlight ? -1 : 0));
    ordered.forEach(spec => {
      const row = byName.get(spec.name);
      if (!row) return;
      const isActive = spec.name === activeRadarHighlight;
      const polyPts = axes.map((ax, i) => pt(i, row[ax.key] || 0).map(v => v.toFixed(1)).join(',')).join(' ');
      const opacity = isActive ? 1 : 0.48;
      parts.push(`<polygon points="${polyPts}" fill="${spec.color}" fill-opacity="${isActive ? spec.fillOpacity : 0.03}" stroke="${spec.color}" stroke-width="${isActive ? spec.width + 0.6 : 1.4}" stroke-opacity="${opacity}" />`);
      axes.forEach((ax, i) => {
        const val = row[ax.key] || 0;
        const [vx, vy] = pt(i, val);
        const axName = isZh() ? ax.zh : ax.en;
        parts.push(`<circle class="radar-pt" cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="${isActive ? 4.8 : 3.2}" fill="${spec.color}" stroke="#fff" stroke-width="1.5" opacity="${isActive ? 1 : 0.65}" data-model="${esc(spec.name)}" data-axis="${esc(axName)}" data-val="${val.toFixed(1)}" tabindex="0" />`);
      });
    });

    svg.setAttribute('viewBox', '-30 -8 520 456');
    svg.innerHTML = parts.join('');

    svg.querySelectorAll('.radar-pt').forEach(circle => {
      const show = () => {
        if (!tooltip) return;
        tooltip.hidden = false;
        tooltip.innerHTML = `<strong>${esc(circle.dataset.model)}</strong><br>${esc(circle.dataset.axis)}: <b>${esc(circle.dataset.val)}</b>`;
        const rect = svg.getBoundingClientRect();
        const cxAttr = parseFloat(circle.getAttribute('cx'));
        const cyAttr = parseFloat(circle.getAttribute('cy'));
        tooltip.style.left = `${((cxAttr + 30) / 520) * rect.width + 10}px`;
        tooltip.style.top = `${Math.max(4, ((cyAttr + 8) / 456) * rect.height - 44)}px`;
      };
      const hide = () => { if (tooltip) tooltip.hidden = true; };
      circle.addEventListener('mouseenter', show);
      circle.addEventListener('focus', show);
      circle.addEventListener('mouseleave', hide);
      circle.addEventListener('blur', hide);
    });

    legend.innerHTML = featured.map(spec => {
      const row = byName.get(spec.name);
      if (!row) return '';
      const active = spec.name === activeRadarHighlight;
      return `<button type="button" class="radar-chip" data-radar-model="${esc(spec.name)}" aria-pressed="${active}">
        <span class="radar-chip-left">
          <span class="swatch" style="background:${spec.color}"></span>
          <span>${esc(spec.name)}</span>
        </span>
        <span class="radar-chip-score">${row.avg.toFixed(row.is_ours ? 2 : 1)}</span>
      </button>`;
    }).join('');

    legend.querySelectorAll('.radar-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        activeRadarHighlight = btn.dataset.radarModel;
        renderRabRadar();
      });
    });
  }

  // 4. RAB Full Leaderboard Table
  function renderRabLeaderboard() {
    const tbody = document.getElementById('rab-leaderboard-body');
    const status = document.getElementById('rab-status');
    if (!tbody || !DATA) return;

    let rows = DATA.rab_leaderboard.filter(r => {
      if (rabParadigmFilter !== 'all' && r.paradigm !== rabParadigmFilter) return false;
      if (rabSearchQuery && !r.name.toLowerCase().includes(rabSearchQuery.toLowerCase())) return false;
      return true;
    });

    rows.sort((a, b) => {
      const va = a[rabSortKey] ?? -1;
      const vb = b[rabSortKey] ?? -1;
      return rabSortDir === 'desc' ? vb - va : va - vb;
    });

    const maxAvg = 100;
    tbody.innerHTML = rows.map((r, i) => {
      const pct = r.avg != null ? Math.min(100, (r.avg / maxAvg) * 100) : 0;
      const fmt = (v, dec = 1) => (v == null ? '—' : v.toFixed(dec));
      const pLabel = r.paradigm === 'agentic'
        ? (isZh() ? '智能体 RUA' : 'Agentic RUA')
        : (isZh() ? '端到端 VLA/WAM' : 'End-to-End VLA/WAM');
      return `<tr class="${r.is_ours ? 'own-row' : ''}">
        <td>${i + 1}</td>
        <td>${esc(r.name)}</td>
        <td><span class="paradigm-badge ${r.paradigm === 'agentic' ? 'is-agent' : 'is-vla'}">${esc(pLabel)}</span></td>
        <td>${fmt(r.manip)}</td>
        <td>${fmt(r.discov)}</td>
        <td>${fmt(r.reason)}</td>
        <td>${fmt(r.recov)}</td>
        <td>${fmt(r.robust)}</td>
        <td><strong>${fmt(r.avg, r.is_ours ? 2 : 1)}</strong></td>
        <td class="score-bar-cell"><div class="score-bar-track"><div class="score-bar-fill" style="width:${pct.toFixed(1)}%"></div></div></td>
      </tr>`;
    }).join('');

    if (status) {
      status.textContent = isZh()
        ? `当前显示 ${rows.length} / ${DATA.rab_leaderboard.length} 个系统 · 0–100 百分制（越高越好）`
        : `Showing ${rows.length} of ${DATA.rab_leaderboard.length} systems · 0–100 percentage scale (higher is better)`;
    }
  }

  function renderRabPaired37() {
    const tbody = document.getElementById('rab-paired-body');
    if (!tbody || !DATA) return;
    tbody.innerHTML = DATA.rab_paired_37.map(r => `<tr>
      <td>${esc(r.dimension)}</td>
      <td>${esc(r.task)}${r.bonus_note ? ' *' : ''}</td>
      <td>${r.inst_id}</td>
      <td>${esc(r.gpt61)}</td>
      <td><strong>${esc(r.gpt62)}</strong></td>
    </tr>`).join('');
  }

  // 5. B1K Summary Bars + 100-Task Explorer
  function renderB1kSummary() {
    const host = document.getElementById('b1k-summary-bars');
    if (!host || !DATA) return;
    const isQ = b1kOverviewMetric === 'q';
    const maxVal = isQ ? 1.0 : 100.0;
    const generalist = DATA.b1k_summary.filter(r => r.paradigm === 'generalist');
    const routed = DATA.b1k_summary.filter(r => r.paradigm === 'routed');

    const renderGroup = (title, items, cls) => `<div class="bar-group">
      <div class="bar-group-title">${esc(title)}</div>
      ${items.map(r => {
        const val = isQ ? r.q : r.sr;
        const pct = Math.min(100, (val / maxVal) * 100);
        const valStr = isQ ? r.q.toFixed(4) : `${r.sr.toFixed(2)}%`;
        return `<div class="bar-row">
          <div class="bar-row-label">
            <span class="bar-row-name">${esc(r.name)}<small>${esc(r.scope)}</small></span>
            <span class="bar-row-val">${esc(valStr)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${r.is_ours ? 'is-ours' : cls}" style="width:${pct.toFixed(1)}%"></div></div>
        </div>`;
      }).join('')}
    </div>`;

    host.innerHTML = `<div class="two-col">
      ${renderGroup(isZh() ? '单一共享通用 RUA（无逐任务训练或路由）' : 'Single Shared Generalist RUAs (Zero Per-Task Training / Routing)', generalist, '')}
      ${renderGroup(isZh() ? '官方 Verified 逐任务训练/路由系统（组织方验证切分）' : 'Official Verified Task-Routed Systems (Organizer-Verified Test Splits)', routed, 'is-routed')}
    </div>`;
  }

  function renderB1kTable() {
    const tbody = document.getElementById('b1k-task-body');
    const status = document.getElementById('b1k-status');
    if (!tbody || !DATA) return;

    let rows = DATA.b1k_tasks_100.filter(r => {
      if (b1kFilter === 'success' && !r.success) return false;
      if (b1kFilter === 't00_19' && r.task_id >= 20) return false;
      if (b1kFilter === 'partial' && (r.success || r.q === 0)) return false;
      if (b1kFilter === 'cutoff' && r.termination_reason !== 'episode_wall_budget') return false;
      if (b1kSearchQuery) {
        const q = b1kSearchQuery.toLowerCase();
        if (!r.id.toLowerCase().includes(q) && !r.task_name.toLowerCase().includes(q) && !r.display_name.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

    rows.sort((a, b) => {
      const va = a[b1kSortKey];
      const vb = b[b1kSortKey];
      return b1kSortDir === 'desc' ? vb - va : va - vb;
    });

    tbody.innerHTML = rows.map(r => {
      const q61 = r.gpt61_q !== undefined ? `${r.gpt61_q.toFixed(3)}${r.gpt61_cutoff ? '†' : ''}` : '—';
      const qrh = r.rh_q !== undefined ? `${r.rh_q.toFixed(3)}${r.rh_estimated ? '*' : ''}` : '—';
      const term = r.termination_reason === 'episode_wall_budget'
        ? (isZh() ? '墙钟截止' : 'wall_budget')
        : (r.success ? (isZh() ? '完成' : 'completed') : esc(r.termination_reason));
      return `<tr class="${r.success ? 'own-row' : ''}">
        <td><strong>${esc(r.id)}</strong></td>
        <td><code>${esc(r.task_name)}</code></td>
        <td><strong>${r.q.toFixed(3)}${r.gpt62_cutoff ? '†' : ''}</strong></td>
        <td><span class="status-pill ${r.success ? 'is-ok' : 'is-partial'}">${r.success ? (isZh() ? '成功' : 'Yes') : (isZh() ? '未全成' : 'No')}</span></td>
        <td>${q61}</td>
        <td>${qrh}</td>
        <td>${r.steps.toLocaleString()}</td>
        <td>${r.turns}</td>
        <td>${term}</td>
      </tr>`;
    }).join('');

    if (status) {
      const meanQ = rows.length ? (rows.reduce((s, r) => s + r.q, 0) / rows.length).toFixed(4) : '0.0000';
      const srCount = rows.filter(r => r.success).length;
      status.textContent = isZh()
        ? `当前显示 ${rows.length} / 100 项任务 · 本子集平均 Q-score: ${meanQ} · 完整成功: ${srCount}`
        : `Showing ${rows.length} of 100 tasks · Subset Mean Q: ${meanQ} · Complete Success: ${srCount}`;
    }
  }

  // 6. Scaling & Ablation
  function renderScalingAndAblation() {
    const scaleHost = document.getElementById('scaling-bars');
    const ablHost = document.getElementById('ablation-bars');
    const ablBody = document.getElementById('ablation-table-body');
    if (!DATA) return;

    if (scaleHost) {
      const rows = [
        { label: isZh() ? 'B1K (T00–T19) 平均 Q-score' : 'B1K (T00–T19) Mean Q-score', v61: 0.3931, v62: 0.6448, max: 1.0, fmt: v => v.toFixed(4) },
        { label: isZh() ? 'B1K (T00–T19) 成功率 (%)' : 'B1K (T00–T19) Success Rate (%)', v61: 25.00, v62: 50.00, max: 100, fmt: v => `${v.toFixed(1)}%` },
        ...DATA.backbone_scaling.rab_paired_37.map(r => ({
          label: `RAB ${r.metric}`,
          v61: r.gpt61,
          v62: r.gpt62,
          max: 100,
          fmt: v => v.toFixed(2)
        }))
      ];
      scaleHost.innerHTML = rows.map(r => `
        <div class="bar-row">
          <div class="bar-row-label">
            <span class="bar-row-name">${esc(r.label)}</span>
            <span class="bar-row-val">6.1: ${r.fmt(r.v61)} → <span style="color:var(--blue-dark)">6.2: ${r.fmt(r.v62)}</span></span>
          </div>
          <div class="bar-track" style="margin-bottom:3px;height:6px;"><div class="bar-fill" style="width:${(r.v61 / r.max) * 100}%"></div></div>
          <div class="bar-track" style="height:8px;"><div class="bar-fill is-ours" style="width:${(r.v62 / r.max) * 100}%"></div></div>
        </div>`).join('');
    }

    if (ablHost) {
      const isQ = ablationMetric === 'q';
      const max = isQ ? 0.8 : 65;
      ablHost.innerHTML = DATA.ablation_b1k.map(r => {
        const val = isQ ? r.q : r.sr;
        const valStr = isQ ? r.q.toFixed(4) : `${r.sr.toFixed(2)}%`;
        return `<div class="bar-row">
          <div class="bar-row-label">
            <span class="bar-row-name">${esc(r.variant)}</span>
            <span class="bar-row-val">${valStr}</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${r.is_full ? 'is-ours' : 'is-teal'}" style="width:${Math.min(100, (val / max) * 100).toFixed(1)}%"></div></div>
        </div>`;
      }).join('');
    }

    if (ablBody) {
      const tick = v => (v ? '✓' : '×');
      ablBody.innerHTML = DATA.ablation_b1k.map(r => `<tr class="${r.is_full ? 'own-row' : ''}">
        <td>${esc(r.variant)}</td>
        <td>${tick(r.tsdf)}</td>
        <td>${tick(r.mask)}</td>
        <td>${tick(r.prior)}</td>
        <td>${tick(r.goal)}</td>
        <td>${tick(r.motion)}</td>
        <td><strong>${r.q.toFixed(4)}</strong></td>
        <td><strong>${r.sr.toFixed(2)}%</strong></td>
      </tr>`).join('');
    }
  }

  // 7. Efficiency Strip
  function renderEfficiency() {
    const host = document.getElementById('efficiency-strip');
    if (!host || !DATA) return;
    const labelsZh = {
      'Wall-clock time (min)': '单回合总耗时 (分钟)',
      'Decision turns': '平均决策轮数',
      'Total tokens (M)': '总 Token (百万)',
      'Uncached input tokens (M)': '未命中缓存输入 (M)',
      'Output tokens (K)': '输出 Token (千)'
    };
    host.innerHTML = DATA.efficiency_rab.metrics.map(m => `
      <div class="eff-card">
        <div class="eff-card-label">${esc(isZh() ? (labelsZh[m.label] || m.label) : m.label)}</div>
        <div class="eff-card-val">${m.gpt62}</div>
        <div class="eff-card-sub">GPT-6.1-sol: ${m.gpt61}</div>
      </div>`).join('');
  }

  function wireControls() {
    const rabFilterSel = document.getElementById('rab-paradigm-filter');
    const rabSortSel = document.getElementById('rab-sort-select');
    const rabSearch = document.getElementById('rab-search');
    if (rabFilterSel) rabFilterSel.addEventListener('change', e => { rabParadigmFilter = e.target.value; renderRabLeaderboard(); });
    if (rabSortSel) rabSortSel.addEventListener('change', e => { rabSortKey = e.target.value; renderRabLeaderboard(); });
    if (rabSearch) rabSearch.addEventListener('input', e => { rabSearchQuery = e.target.value.trim(); renderRabLeaderboard(); });

    const b1kFilterSel = document.getElementById('b1k-filter-select');
    const b1kSortSel = document.getElementById('b1k-sort-select');
    const b1kSearch = document.getElementById('b1k-search');
    if (b1kFilterSel) b1kFilterSel.addEventListener('change', e => { b1kFilter = e.target.value; renderB1kTable(); });
    if (b1kSortSel) b1kSortSel.addEventListener('change', e => {
      const [key, dir] = e.target.value.split(':');
      b1kSortKey = key;
      b1kSortDir = dir || 'asc';
      renderB1kTable();
    });
    if (b1kSearch) b1kSearch.addEventListener('input', e => { b1kSearchQuery = e.target.value.trim(); renderB1kTable(); });

    document.querySelectorAll('[data-b1k-metric]').forEach(btn => {
      btn.addEventListener('click', () => {
        b1kOverviewMetric = btn.dataset.b1kMetric;
        document.querySelectorAll('[data-b1k-metric]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderB1kSummary();
      });
    });

    document.querySelectorAll('[data-ablation-metric]').forEach(btn => {
      btn.addEventListener('click', () => {
        ablationMetric = btn.dataset.ablationMetric;
        document.querySelectorAll('[data-ablation-metric]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderScalingAndAblation();
      });
    });
  }

  function renderAll() {
    renderDemoChapters();
    renderTrajectoryFilters();
    renderTrajectoryCards();
    renderRabRadar();
    renderRabLeaderboard();
    renderRabPaired37();
    renderB1kSummary();
    renderB1kTable();
    renderScalingAndAblation();
    renderEfficiency();
  }

  fetch('assets/data/benchmarks.json')
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(json => {
      DATA = json;
      wireControls();
      renderAll();
      window.addEventListener('mobilerua:langchange', renderAll);
    })
    .catch(err => {
      console.error('Failed to load benchmarks.json:', err);
    });
})();
