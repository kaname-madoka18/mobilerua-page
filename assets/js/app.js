(() => {
  'use strict';

  const hero = document.querySelector('#top');
  const heroVideo = document.querySelector('.hero-media');
  const heroPause = document.querySelector('.hero-pause');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

  let wantsMotion = !motionQuery.matches && !(connection && connection.saveData);
  let heroInView = true;
  let heroAllowedToLoad = false;

  function loadPoster(video) {
    if (video && video.dataset.poster && !video.hasAttribute('poster')) {
      video.poster = video.dataset.poster;
    }
  }

  function syncHeroButton() {
    if (!heroPause || !heroVideo) return;
    const paused = heroVideo.paused;
    heroPause.textContent = paused ? '▶' : '❚❚';
    heroPause.setAttribute('aria-pressed', String(!paused));
    const lang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en';
    heroPause.setAttribute(
      'aria-label',
      paused
        ? (lang === 'zh' ? '播放背景视频' : 'Play background video')
        : (lang === 'zh' ? '暂停背景视频' : 'Pause background video')
    );
  }

  function updateHeroPlayback() {
    if (!heroVideo) return;
    const shouldPlay = heroAllowedToLoad && wantsMotion && heroInView && !document.hidden;
    if (shouldPlay) {
      if (!heroVideo.getAttribute('src') && heroVideo.dataset.src) {
        heroVideo.src = heroVideo.dataset.src;
      }
      heroVideo.play().catch(() => {});
    } else {
      heroVideo.pause();
    }
    syncHeroButton();
  }

  if (hero && heroVideo) {
    if (heroPause) {
      heroPause.hidden = false;
      heroPause.addEventListener('click', () => {
        heroAllowedToLoad = true;
        wantsMotion = heroVideo.paused;
        updateHeroPlayback();
      });
    }
    heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-ready'));
    heroVideo.addEventListener('play', syncHeroButton);
    heroVideo.addEventListener('pause', syncHeroButton);
    motionQuery.addEventListener('change', () => {
      wantsMotion = !motionQuery.matches && !(connection && connection.saveData);
      updateHeroPlayback();
    });
    if (connection && typeof connection.addEventListener === 'function') {
      connection.addEventListener('change', () => {
        wantsMotion = !motionQuery.matches && !connection.saveData;
        updateHeroPlayback();
      });
    }
    new IntersectionObserver(([entry]) => {
      heroInView = entry.isIntersecting;
      updateHeroPlayback();
    }, { threshold: 0.05 }).observe(hero);
    document.addEventListener('visibilitychange', updateHeroPlayback);
    window.addEventListener('mobilerua:langchange', syncHeroButton);
    syncHeroButton();

    const scheduleHeroLoad = () => {
      const startHero = () => {
        heroAllowedToLoad = true;
        updateHeroPlayback();
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(startHero, { timeout: 800 });
      } else {
        setTimeout(startHero, 300);
      }
    };
    if (document.readyState === 'complete') {
      scheduleHeroLoad();
    } else {
      window.addEventListener('load', scheduleHeroLoad, { once: true });
    }
  }

  // Scroll progress bar (compositor-only transform)
  const progressBar = document.querySelector('.scroll-progress');
  let scrollTicking = false;
  if (progressBar) {
    window.addEventListener('scroll', () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        progressBar.style.transform = `scaleX(${ratio})`;
        scrollTicking = false;
      });
    }, { passive: true });
  }

  // Sticky chapter active state
  const sections = document.querySelectorAll('main section[id]');
  const navLinks = document.querySelectorAll('.chapter-links a');
  if (sections.length && navLinks.length) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting);
      if (!visible.length) return;
      const id = visible[0].target.id;
      navLinks.forEach(link => {
        if (link.getAttribute('href') === `#${id}`) {
          link.setAttribute('aria-current', 'true');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-14% 0px -60% 0px', threshold: 0 });
    sections.forEach(sec => observer.observe(sec));
  }

  // Figure & Trajectory frame zoom dialog
  const figureDialog = document.querySelector('#figure-dialog');
  const figureImg = figureDialog ? figureDialog.querySelector('img') : null;
  const figureTitle = figureDialog ? figureDialog.querySelector('.dialog-title') : null;

  window.openFigureDialog = (src, alt, titleText) => {
    if (!figureDialog || !figureImg || !figureTitle) return;
    figureImg.src = src;
    figureImg.alt = alt || titleText || '';
    figureTitle.textContent = titleText || alt || '';
    figureDialog.showModal();
  };

  document.addEventListener('click', evt => {
    const trigger = evt.target.closest('.figure-trigger');
    if (!trigger) return;
    const img = trigger.querySelector('img');
    if (!img) return;
    window.openFigureDialog(img.currentSrc || img.src, img.alt, trigger.getAttribute('data-caption') || img.alt);
  });

  // Hero full Demo modal
  const videoDialog = document.querySelector('#video-dialog');
  const modalVideo = videoDialog ? videoDialog.querySelector('video') : null;
  document.querySelectorAll('[data-open-video]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!videoDialog || !modalVideo) return;
      if (heroVideo) heroVideo.pause();
      loadPoster(modalVideo);
      if (!modalVideo.getAttribute('src') && modalVideo.dataset.src) {
        modalVideo.src = modalVideo.dataset.src;
      }
      videoDialog.showModal();
      modalVideo.play().catch(() => {});
    });
  });

  document.querySelectorAll('dialog').forEach(dialog => {
    const closeBtn = dialog.querySelector('.dialog-close');
    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', evt => {
      if (evt.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.querySelectorAll('video').forEach(v => v.pause());
    });
  });

  // Pause off-screen inline videos without eager preloading on scroll
  const inlineVideos = document.querySelectorAll('.inline-video');
  if (inlineVideos.length) {
    const videoLoader = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target;
        if (entry.isIntersecting) {
          loadPoster(video);
        } else {
          video.pause();
        }
      });
    }, { rootMargin: '240px 0px' });
    inlineVideos.forEach(v => videoLoader.observe(v));
  }

  document.querySelectorAll('video:not(.hero-media)').forEach(video => {
    video.addEventListener('play', () => {
      document.querySelectorAll('video:not(.hero-media)').forEach(other => {
        if (other !== video) other.pause();
      });
    });
  });

  // BibTeX copy
  const copyBtn = document.querySelector('.copy-button');
  const citationCode = document.querySelector('#citation-text');
  const copyStatus = document.querySelector('.copy-status');
  if (copyBtn && citationCode && copyStatus) {
    copyBtn.addEventListener('click', async () => {
      const lang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en';
      const text = citationCode.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = lang === 'zh' ? '已复制 ✓' : 'Copied ✓';
        copyStatus.textContent = lang === 'zh' ? 'BibTeX 已复制到剪贴板。' : 'BibTeX copied to clipboard.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(citationCode);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        copyStatus.textContent = lang === 'zh' ? '已选中引用文本，请按 Ctrl+C / ⌘C 复制。' : 'Citation selected. Press Ctrl+C or ⌘C to copy.';
      }
      setTimeout(() => {
        const curLang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en';
        copyBtn.textContent = curLang === 'zh' ? '复制 BibTeX' : 'Copy BibTeX';
      }, 2200);
    });
  }
})();
