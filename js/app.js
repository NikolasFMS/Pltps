(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});
  const i18n = App.i18n;
  const storage = App.storage;
  const sound = App.sound;
  const wakeLock = App.wakeLock;
  const pwa = App.pwa;
  const ui = App.ui;
  const engine = App.engine;

  const esc = ui.esc;
  const icon = ui.icon;

  const initialSettings = storage.loadSettings();
  const initialSetupPrefs = storage.loadSetupPrefs();

  function getLang() {
    return i18n.getLang(state.settings);
  }

  function t(key, vars) {
    return i18n.t(getLang(), key, vars);
  }

  function getVariantBounds(variant) {
    if (variant === 'sydney') return { min: 6, max: 14 };
    if (variant === 'chameleon') return { min: 4, max: 10 };
    return { min: 3, max: 8 };
  }

  function initRoster(lang) {
    const saved = storage.loadSavedPlayers();
    const defaults = i18n.getDefaultPlayerNames(lang);
    const out = [];
    for (let i = 0; i < 14; i++) {
      const remembered = saved && saved.roster ? saved.roster[i] : '';
      if (typeof remembered === 'string' && remembered.length > 0) {
        out.push(remembered);
      } else {
        out.push(defaults[i] || i18n.t(lang, 'playerPlaceholder', { num: i + 1 }));
      }
    }
    return out;
  }

  function initPlayerCount(variant) {
    const saved = storage.loadSavedPlayers();
    const bounds = getVariantBounds(variant);
    if (saved && saved.count) {
      return Math.max(bounds.min, Math.min(bounds.max, saved.count));
    }
    return variant === 'sydney' ? 9 : 4;
  }

  // Global application state
  const state = {
    settings: initialSettings,
    customNouns: storage.loadCustomNouns(),
    digitalGame: storage.loadDigitalGame(),
    paperState: storage.loadPaperMode(),
    dingoRecord: storage.loadDingoRecord(),
    route: 'home',
    setupTarget: 'digital',

    // Connectivity & Offline cache status
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    offlineCache: null,

    // Modals & Home confirmations
    settingsOpen: false,
    rulesOpen: false,
    showIOSHint: false,
    confirmReinstall: false,
    reinstalling: false,
    reinstallError: '',
    confirmDiscardDigital: false,
    confirmDiscardPaper: false,

    // Setup transient state (restored from remembered prefs & players)
    setupStep: 1,
    setupVariant: initialSetupPrefs.variant,
    setupSydneyWithDingo: initialSetupPrefs.sydneyWithDingo,
    setupHandSize: initialSetupPrefs.handSize,
    setupPlayerCount: initPlayerCount(initialSetupPrefs.variant),
    setupRoster: initRoster(initialSettings.language),

    // Digital flow transient state
    selectedCardIdx: null,
    selectedSlotsToEliminate: [],
    sydneySelection: [0, 1, 2],
    accusedGuideIdx: null,

    // Paper flow transient state
    paperRevealHand: false,
    paperDrawnExtraWord: null,

    // Modules transient state
    activeModule: 'numbers',
    modSecretNum: engine.drawRandomSlotNumber(),
    modBoardWords: [],
    modNounPool: [],
    modAdjDeck: engine.shuffleArray(i18n.getAdjectives(initialSettings.language)),
    modDrawnAdjs: [],
    customFeedback: '',
    confirmClearCustom: false,
  };

  // Theme application (auto / light / dark)
  const darkMediaQuery =
    window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(themePref) {
    const pref = themePref || 'auto';
    const isDark =
      pref === 'dark' || (pref === 'auto' && darkMediaQuery && darkMediaQuery.matches);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0B1120' : '#FFFFFF');
  }

  function applyLanguageMeta(lang) {
    document.documentElement.lang = lang === 'en' ? 'en' : 'ru';
    document.title = i18n.t(lang, 'docTitle');
  }

  applyTheme(state.settings.theme);
  applyLanguageMeta(getLang());

  if (darkMediaQuery && darkMediaQuery.addEventListener) {
    darkMediaQuery.addEventListener('change', function () {
      if (state.settings.theme === 'auto') {
        applyTheme('auto');
      }
    });
  }

  // Init initial route from storage
  (function initRoute() {
    const savedRoute = storage.loadSavedRoute();
    if (savedRoute === 'digital-game' && state.digitalGame) state.route = 'digital-game';
    else if (savedRoute === 'paper-mode' && state.paperState) state.route = 'paper-mode';
    else if (savedRoute === 'modules') state.route = 'modules';
    else state.route = 'home';

    if (state.digitalGame && state.digitalGame.guideIndices) {
      state.sydneySelection = state.digitalGame.guideIndices.slice(0, 3);
    }

    const shuffled = engine.shuffleArray(engine.getAllNouns(state.customNouns, getLang()));
    state.modBoardWords = shuffled.slice(0, 8);
    state.modNounPool = shuffled.slice(8);
  })();

  // Clean ?reinstall query param if present
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('reinstall')) {
      url.searchParams.delete('reinstall');
      window.history.replaceState({}, '', url.toString());
    }
  } catch (_) {}

  // Init sound & wakeLock
  sound.init(state.settings);
  wakeLock.setEnabled(state.settings.keepAwake);

  function refreshOfflineCacheStatus() {
    storage.checkOfflineCacheStatus().then(function (status) {
      state.offlineCache = status;
      if (state.settingsOpen) renderModals();
    });
  }

  window.addEventListener('online', function () {
    state.isOnline = true;
    refreshOfflineCacheStatus();
    if (state.settingsOpen) renderModals();
  });

  window.addEventListener('offline', function () {
    state.isOnline = false;
    if (state.settingsOpen) renderModals();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      setTimeout(refreshOfflineCacheStatus, 400);
    });
  }

  pwa.onChange = function () {
    if (state.route === 'home') renderHome();
    if (state.settingsOpen) renderModals();
  };

  // Close open modals on Escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (state.settingsOpen || state.rulesOpen)) {
      state.settingsOpen = false;
      state.rulesOpen = false;
      renderModals();
    }
  });

  // Protect active games against accidental tab close / refresh
  window.addEventListener('beforeunload', function (e) {
    const inActiveDigital =
      state.route === 'digital-game' &&
      state.digitalGame &&
      state.digitalGame.screen !== 'game-over';
    const inActivePaper =
      state.route === 'paper-mode' &&
      state.paperState &&
      state.paperState.screen !== 'paper-summary';
    if (!inActiveDigital && !inActivePaper) return;
    e.preventDefault();
    e.returnValue = '';
  });

  // Persistence helpers
  function persistDigital(next) {
    state.digitalGame = next;
    storage.saveDigitalGame(next);
  }

  function persistPaper(next) {
    state.paperState = next;
    storage.savePaperMode(next);
  }

  function persistRoute(next) {
    state.route = next;
    storage.saveActiveRoute(next);
  }

  function persistPlayers() {
    storage.saveSavedPlayers({
      count: state.setupPlayerCount,
      roster: state.setupRoster,
    });
  }

  function persistSetupPrefs() {
    storage.saveSetupPrefs({
      variant: state.setupVariant,
      sydneyWithDingo: state.setupSydneyWithDingo,
      handSize: state.setupHandSize,
    });
  }

  function recordDingo(score) {
    state.dingoRecord = storage.updateDingoRecord(score);
  }

  function switchLanguage(nextLang) {
    const target = nextLang === 'en' ? 'en' : 'ru';
    if (target === getLang()) return;

    sound.tap();
    state.settings = Object.assign({}, state.settings, { language: target });
    storage.saveSettings(state.settings);
    applyLanguageMeta(target);

    // Live-translate untouched default player names in setup roster
    state.setupRoster = state.setupRoster.map(function (name) {
      return i18n.translatePlayerName(name, target);
    });
    persistPlayers();

    // Live-translate active digital & paper games so zero untranslated built-in words remain
    if (state.digitalGame) {
      persistDigital(engine.translateDigitalGame(state.digitalGame, target));
    }
    if (state.paperState) {
      persistPaper(engine.translatePaperModeState(state.paperState, target));
    }

    // Live-translate module decks & drawn cards
    state.modBoardWords = state.modBoardWords.map(function (w) {
      return i18n.translateNoun(w, target);
    });
    state.modNounPool = state.modNounPool.map(function (w) {
      return i18n.translateNoun(w, target);
    });
    state.modAdjDeck = state.modAdjDeck.map(function (w) {
      return i18n.translateAdj(w, target);
    });
    state.modDrawnAdjs = state.modDrawnAdjs.map(function (w) {
      return i18n.translateAdj(w, target);
    });
    state.customFeedback = '';

    render();
  }

  function openSetup(target) {
    state.setupTarget = target;
    state.setupStep = 1;
    const savedPrefs = storage.loadSetupPrefs();
    state.setupVariant = savedPrefs.variant;
    state.setupSydneyWithDingo = savedPrefs.sydneyWithDingo;
    state.setupHandSize = savedPrefs.handSize;

    if (
      target === 'paper' &&
      (state.setupVariant === 'chameleon' || state.setupVariant === 'sydney')
    ) {
      state.setupVariant = 'koala';
    }

    const bounds = getVariantBounds(state.setupVariant);
    state.setupPlayerCount = Math.max(bounds.min, Math.min(bounds.max, state.setupPlayerCount));
    persistRoute('setup-digital');
    render();
  }

  // DOM roots
  let topbarEl;
  let viewEl;
  let modalRootEl;

  function getHeader() {
    if (state.route === 'home') return { title: t('appTitle') };
    if (state.route === 'setup-digital') {
      return {
        title: state.setupTarget === 'digital' ? t('topSetupDigital') : t('topSetupPaper'),
      };
    }
    if (state.route === 'digital-game' && state.digitalGame) {
      const g = state.digitalGame;
      const tag =
        g.variant === 'chameleon'
          ? t('tagChameleon')
          : g.variant === 'dingo'
          ? t('tagDingo')
          : g.variant === 'sydney'
          ? t('tagSydney')
          : '';
      const roundStr = g.roundNumber + (g.maxRounds ? '/' + g.maxRounds : '');
      return {
        title: t('topRound', { round: roundStr }),
        meta: tag + t('topScore', { score: g.score }),
      };
    }
    if (state.route === 'paper-mode' && state.paperState) {
      const p = state.paperState;
      const roundStr = p.roundNumber + (p.maxRounds ? '/' + p.maxRounds : '');
      return {
        title: t('topRound', { round: roundStr }),
        meta: t('topScore', { score: p.score }),
      };
    }
    return { title: t('topModules') };
  }

  function renderTopBar() {
    const h = getHeader();
    const lang = getLang();
    const showBack = state.route === 'setup-digital' || state.route === 'modules';
    const showHome = state.route === 'digital-game' || state.route === 'paper-mode';

    topbarEl.innerHTML =
      '<div class="topbar-inner px-safe">' +
      '<div class="topbar-left">' +
      (showBack
        ? '<button type="button" id="btn-top-back" aria-label="' +
          esc(t('ariaBack')) +
          '" class="icon-btn icon-btn-left">' +
          icon('arrowLeft', 'ico-5') +
          '</button>'
        : '') +
      (showHome && !showBack
        ? '<button type="button" id="btn-top-home" aria-label="' +
          esc(t('ariaHome')) +
          '" class="icon-btn icon-btn-left">' +
          icon('home', 'ico-5') +
          '</button>'
        : '') +
      '<div class="topbar-title-wrap">' +
      '<span class="topbar-title truncate">' +
      esc(h.title) +
      '</span>' +
      (h.meta
        ? '<span class="topbar-meta truncate tabular-nums">' + esc(h.meta) + '</span>'
        : '') +
      '</div>' +
      '</div>' +
      '<div class="topbar-actions">' +
      '<button type="button" id="btn-top-lang" class="lang-btn" aria-label="' +
      esc(t('ariaLangToggle')) +
      '" title="' +
      esc(t('ariaLangToggle')) +
      '">' +
      (lang === 'en' ? 'EN' : 'RU') +
      '</button>' +
      '<button type="button" id="btn-top-settings" aria-label="' +
      esc(t('ariaSettings')) +
      '" class="icon-btn icon-btn-right">' +
      icon('settings', 'ico-5') +
      '</button>' +
      '</div>' +
      '</div>';

    const backBtn = document.getElementById('btn-top-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        sound.tap();
        persistRoute('home');
        render();
      });
    }
    const homeBtn = document.getElementById('btn-top-home');
    if (homeBtn) {
      homeBtn.addEventListener('click', function () {
        sound.tap();
        persistRoute('home');
        render();
      });
    }
    document.getElementById('btn-top-lang').addEventListener('click', function () {
      switchLanguage(getLang() === 'en' ? 'ru' : 'en');
    });
    document.getElementById('btn-top-settings').addEventListener('click', function () {
      sound.tap();
      state.settingsOpen = true;
      state.confirmReinstall = false;
      state.reinstallError = '';
      renderModals();
      refreshOfflineCacheStatus();
    });
  }

  // Reusable Hold-to-Confirm binding
  function bindHoldConfirm(btnEl, opts) {
    if (!btnEl) return;
    const durationMs = opts.durationMs || 550;
    const fillEl = btnEl.querySelector('.hold-btn-fill');
    const textEl = btnEl.querySelector('.hold-btn-label');
    const defaultLabel = opts.label;
    const holdingLabel = opts.holdingLabel || t('holdingDefault');

    let rafId = null;
    let startTime = 0;
    let fired = false;

    function stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fillEl) fillEl.style.width = '0%';
      if (textEl) textEl.textContent = defaultLabel;
    }

    btnEl.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    btnEl.addEventListener('pointerdown', function (e) {
      if (btnEl.disabled) return;
      if (btnEl.setPointerCapture) {
        try {
          btnEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      fired = false;
      sound.tap();
      startTime = performance.now();
      if (textEl) textEl.textContent = holdingLabel;

      function tick(now) {
        const pct = Math.min(1, (now - startTime) / durationMs);
        if (fillEl) fillEl.style.width = Math.round(pct * 100) + '%';
        if (pct >= 1) {
          if (!fired) {
            fired = true;
            stop();
            sound.cardFlip();
            opts.onComplete();
          }
          return;
        }
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    });

    btnEl.addEventListener('pointerup', stop);
    btnEl.addEventListener('pointercancel', stop);
    btnEl.addEventListener('pointerleave', stop);
  }

  // Reusable Hold-to-Peek secret card binding
  function bindHoldPeek(cardEl, onToggle) {
    if (!cardEl) return;
    let active = false;

    function setActive(flag) {
      if (active === flag) return;
      active = flag;
      if (flag) {
        cardEl.classList.add('holding');
        sound.cardFlip();
      } else {
        cardEl.classList.remove('holding');
      }
      onToggle(flag);
    }

    cardEl.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    cardEl.addEventListener('pointerdown', function (e) {
      if (cardEl.setPointerCapture) {
        try {
          cardEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      setActive(true);
    });
    cardEl.addEventListener('pointerup', function () {
      setActive(false);
    });
    cardEl.addEventListener('pointercancel', function () {
      setActive(false);
    });
    cardEl.addEventListener('pointerleave', function () {
      setActive(false);
    });
  }

  /* ==================== HOME SCREEN ==================== */
  function buildResumeBannerHtml(kind, label, sub, confirming) {
    if (confirming) {
      return (
        '<section class="resume-banner">' +
        '<div class="min-w-0">' +
        '<div class="resume-title">' +
        esc(t('discardConfirmPrompt')) +
        '</div>' +
        '<div class="resume-sub truncate">' +
        esc(label) +
        '</div>' +
        '</div>' +
        '<div class="resume-actions">' +
        '<button type="button" data-discard-cancel="' +
        kind +
        '" class="btn-xs btn-outline">' +
        esc(t('discardCancel')) +
        '</button>' +
        '<button type="button" data-discard-confirm="' +
        kind +
        '" class="btn-danger-sm">' +
        esc(t('discardConfirm')) +
        '</button>' +
        '</div>' +
        '</section>'
      );
    }

    return (
      '<section class="resume-banner">' +
      '<div class="min-w-0">' +
      '<div class="resume-title truncate">' +
      esc(label) +
      '</div>' +
      '<div class="resume-sub">' +
      esc(sub) +
      '</div>' +
      '</div>' +
      '<div class="resume-actions">' +
      '<button type="button" data-discard-ask="' +
      kind +
      '" class="btn-discard-icon" aria-label="' +
      esc(t('ariaDiscardGame')) +
      '" title="' +
      esc(t('ariaDiscardGame')) +
      '">' +
      icon('trash', 'ico-4') +
      '</button>' +
      '<button type="button" data-resume-kind="' +
      kind +
      '" class="btn-resume">' +
      icon('rotateCcw', 'ico-4') +
      '<span>' +
      esc(t('resumeBtn')) +
      '</span>' +
      '</button>' +
      '</div>' +
      '</section>'
    );
  }

  function renderHome() {
    const hasSavedDigital = Boolean(state.digitalGame && state.digitalGame.screen !== 'game-over');
    const hasSavedPaper = Boolean(state.paperState && state.paperState.screen !== 'paper-summary');

    let resumeHtml = '';
    if (hasSavedDigital) {
      const label = t('resumeDigitalLabel', {
        round: state.digitalGame.roundNumber,
        score: state.digitalGame.score,
      });
      resumeHtml += buildResumeBannerHtml(
        'digital',
        label,
        t('resumeActiveGame'),
        state.confirmDiscardDigital
      );
    }
    if (hasSavedPaper) {
      const label = t('resumePaperLabel', {
        round: state.paperState.roundNumber,
        score: state.paperState.score,
      });
      resumeHtml += buildResumeBannerHtml(
        'paper',
        label,
        t('resumeActivePaper'),
        state.confirmDiscardPaper
      );
    }

    // Home screen install prompt banner when available (Chromium beforeinstallprompt or iOS Safari)
    let installBannerHtml = '';
    if (!pwa.isInstalled && (pwa.deferredPrompt || pwa.isIOS)) {
      installBannerHtml =
        '<section class="install-banner">' +
        '<div class="install-banner-left">' +
        '<div class="icon-badge-sm badge-pond">' +
        icon('download', 'ico-5') +
        '</div>' +
        '<div class="min-w-0">' +
        '<div class="install-banner-title truncate">' +
        esc(t('homeInstallTitle')) +
        '</div>' +
        '<div class="install-banner-sub truncate">' +
        esc(t('homeInstallSub')) +
        '</div>' +
        '</div>' +
        '</div>' +
        '<button type="button" id="btn-home-install" class="btn btn-sm btn-pond shrink-0">' +
        '<span>' +
        esc(pwa.deferredPrompt ? t('homeInstallBtn') : t('homeInstallIosBtn')) +
        '</span>' +
        '</button>' +
        '</section>';
    }

    const metricsHtml =
      state.dingoRecord > 0 || state.customNouns.length > 0
        ? '<div class="home-metrics">' +
          (state.dingoRecord > 0
            ? '<span class="metric-item tabular-nums">' +
              '<span style="color:#F28C18;display:inline-flex">' +
              icon('trophy', 'ico-35') +
              '</span>' +
              esc(t('homeDingoRecord', { score: state.dingoRecord })) +
              '</span>'
            : '') +
          (state.customNouns.length > 0
            ? '<span class="metric-item metric-ochre tabular-nums">' +
              esc(t('homeCustomWords', { count: state.customNouns.length })) +
              '</span>'
            : '') +
          '</div>'
        : '';

    viewEl.innerHTML =
      '<main class="page page-4xl px-safe page-home stack-35 anim-screen">' +
      resumeHtml +
      '<button type="button" id="btn-home-digital" class="hero-card">' +
      '<div class="hero-left">' +
      '<div class="hero-head">' +
      '<div class="icon-badge badge-ochre">' +
      icon('smartphone', 'ico-5') +
      '</div>' +
      '<div class="min-w-0">' +
      '<h2 class="hero-title">' +
      esc(t('homeDigitalTitle')) +
      '</h2>' +
      '<p class="hero-sub">' +
      esc(t('homeDigitalSub')) +
      '</p>' +
      '</div>' +
      '</div>' +
      '<div class="hero-cta">' +
      icon('play', 'ico-4') +
      '<span>' +
      esc(t('homePlay')) +
      '</span>' +
      '</div>' +
      '</div>' +
      '<div class="hero-mascot">' +
      ui.platypusMascot('cape', 'mascot-24') +
      '</div>' +
      '</button>' +
      '<div class="home-grid">' +
      '<button type="button" id="btn-home-paper" class="home-subcard home-subcard-pond">' +
      '<div class="stack-25">' +
      '<div class="home-subcard-top">' +
      '<div class="icon-badge-sm badge-pond">' +
      icon('notebook', 'ico-5') +
      '</div>' +
      ui.platypusMascot('detective', 'mascot-11') +
      '</div>' +
      '<div>' +
      '<h2 class="home-subcard-title">' +
      esc(t('homePaperTitle')) +
      '</h2>' +
      '<p class="home-subcard-desc">' +
      esc(t('homePaperDesc')) +
      '</p>' +
      '</div>' +
      '</div>' +
      '<div class="home-subcard-cta bg-pond"><span>' +
      esc(t('homeOpen')) +
      '</span>' +
      icon('arrowRight', 'ico-4') +
      '</div>' +
      '</button>' +
      '<button type="button" id="btn-home-modules" class="home-subcard home-subcard-slate">' +
      '<div class="stack-25">' +
      '<div class="home-subcard-top">' +
      '<div class="icon-badge-sm badge-slate">' +
      icon('layers', 'ico-5') +
      '</div>' +
      ui.platypusMascot('chameleon', 'mascot-11') +
      '</div>' +
      '<div>' +
      '<h2 class="home-subcard-title">' +
      esc(t('homeModulesTitle')) +
      '</h2>' +
      '<p class="home-subcard-desc">' +
      esc(t('homeModulesDesc')) +
      '</p>' +
      '</div>' +
      '</div>' +
      '<div class="home-subcard-cta bg-ink"><span>' +
      esc(t('homeChoose')) +
      '</span>' +
      icon('arrowRight', 'ico-4') +
      '</div>' +
      '</button>' +
      '</div>' +
      installBannerHtml +
      '<div class="home-footer-art">' +
      ui.platypusFamily('family-home') +
      ui.pondStrip('pond-strip') +
      metricsHtml +
      '</div>' +
      '</main>';

    viewEl.querySelectorAll('[data-resume-kind]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const kind = btn.getAttribute('data-resume-kind');
        sound.tap();
        state.confirmDiscardDigital = false;
        state.confirmDiscardPaper = false;
        persistRoute(kind === 'digital' ? 'digital-game' : 'paper-mode');
        render();
      });
    });

    viewEl.querySelectorAll('[data-discard-ask]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const kind = btn.getAttribute('data-discard-ask');
        sound.tap();
        if (kind === 'digital') state.confirmDiscardDigital = true;
        else state.confirmDiscardPaper = true;
        renderHome();
      });
    });

    viewEl.querySelectorAll('[data-discard-cancel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const kind = btn.getAttribute('data-discard-cancel');
        sound.tap();
        if (kind === 'digital') state.confirmDiscardDigital = false;
        else state.confirmDiscardPaper = false;
        renderHome();
      });
    });

    viewEl.querySelectorAll('[data-discard-confirm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const kind = btn.getAttribute('data-discard-confirm');
        sound.tap();
        if (kind === 'digital') {
          state.confirmDiscardDigital = false;
          persistDigital(null);
        } else {
          state.confirmDiscardPaper = false;
          persistPaper(null);
        }
        renderHome();
      });
    });

    const homeInstallBtn = document.getElementById('btn-home-install');
    if (homeInstallBtn) {
      homeInstallBtn.addEventListener('click', function () {
        sound.tap();
        if (pwa.deferredPrompt) {
          pwa.install();
        } else if (pwa.isIOS) {
          state.settingsOpen = true;
          state.showIOSHint = true;
          renderModals();
          refreshOfflineCacheStatus();
        }
      });
    }

    document.getElementById('btn-home-digital').addEventListener('click', function () {
      sound.tap();
      openSetup('digital');
    });
    document.getElementById('btn-home-paper').addEventListener('click', function () {
      sound.tap();
      openSetup('paper');
    });
    document.getElementById('btn-home-modules').addEventListener('click', function () {
      sound.tap();
      state.customFeedback = '';
      state.confirmClearCustom = false;
      persistRoute('modules');
      render();
    });
  }

  /* ==================== SETUP SCREEN ==================== */
  function renderSetup() {
    const allowExtended = state.setupTarget === 'digital';
    const v = state.setupVariant;
    const bounds = getVariantBounds(v);
    const minPlayers = bounds.min;
    const maxPlayers = bounds.max;

    if (state.setupStep === 1) {
      const variants = [
        {
          id: 'koala',
          title: t('variantKoalaTitle'),
          meta: t('variantKoalaMeta'),
          mascot: 'default',
          activeCls: 'active-ochre',
        },
      ];
      if (allowExtended) {
        variants.push({
          id: 'chameleon',
          title: t('variantChameleonTitle'),
          meta: t('variantChameleonMeta'),
          mascot: 'chameleon',
          activeCls: 'active-emerald',
        });
      }
      variants.push({
        id: 'dingo',
        title: t('variantDingoTitle'),
        meta: t('variantDingoMeta'),
        mascot: 'cape',
        activeCls: 'active-ochre',
      });
      if (allowExtended) {
        variants.push({
          id: 'sydney',
          title: t('variantSydneyTitle'),
          meta: t('variantSydneyMeta'),
          mascot: 'happy',
          activeCls: 'active-pond',
        });
      }

      const cardsHtml = variants
        .map(function (item) {
          const active = v === item.id;
          return (
            '<button type="button" data-variant="' +
            item.id +
            '" class="variant-card ' +
            (active ? item.activeCls : '') +
            '">' +
            '<div class="min-w-0">' +
            '<div class="variant-title">' +
            esc(item.title) +
            '</div>' +
            '<div class="variant-meta">' +
            esc(item.meta) +
            '</div>' +
            '</div>' +
            ui.platypusMascot(item.mascot, 'mascot-12 shrink-0') +
            '</button>'
          );
        })
        .join('');

      const sydneyDingoHtml =
        v === 'sydney'
          ? '<label class="checkbox-row">' +
            '<span>' +
            esc(t('sydneyWithDingoLabel')) +
            '</span>' +
            '<input type="checkbox" id="chk-sydney-dingo"' +
            (state.setupSydneyWithDingo ? ' checked' : '') +
            ' />' +
            '</label>'
          : '';

      const handOpts = [
        { size: 8, label: t('hand8'), sub: t('hand8Sub') },
        { size: 6, label: t('hand6'), sub: t('hand6Sub') },
        { size: 4, label: t('hand4'), sub: t('hand4Sub') },
      ];

      viewEl.innerHTML =
        '<main class="page page-3xl px-safe page-pad-lg">' +
        '<div class="stack-4 anim-slide-left">' +
        '<div class="step-header">' +
        '<h1 class="page-h1">' +
        esc(t('setupStep1Title')) +
        '</h1>' +
        '<span class="step-counter tabular-nums">1 / 2</span>' +
        '</div>' +
        '<div class="grid-1-sm-2">' +
        cardsHtml +
        '</div>' +
        sydneyDingoHtml +
        '<div class="stack-2">' +
        '<div class="label-xs">' +
        esc(t('handSizeLabel')) +
        '</div>' +
        '<div class="seg-3">' +
        handOpts
          .map(function (opt) {
            return (
              '<button type="button" data-hand="' +
              opt.size +
              '" class="seg-btn ' +
              (state.setupHandSize === opt.size ? 'active' : '') +
              '">' +
              '<span class="seg-btn-main tabular-nums">' +
              esc(opt.label) +
              '</span>' +
              '<span class="seg-btn-sub">' +
              esc(opt.sub) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-3xl">' +
        '<button type="button" id="btn-setup-next" class="btn btn-full btn-ochre">' +
        '<span>' +
        esc(t('btnNextPlayers')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-variant]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextV = btn.getAttribute('data-variant');
          sound.tap();
          state.setupVariant = nextV;
          let target = state.setupPlayerCount;
          if (nextV === 'sydney' && target < 9) target = 9;
          if (nextV === 'chameleon' && target < 4) target = 4;
          if (nextV !== 'sydney' && nextV !== 'chameleon' && target > 8) target = 8;
          state.setupPlayerCount = target;
          persistPlayers();
          if (allowExtended) persistSetupPrefs();
          else storage.saveSetupPrefs(Object.assign(storage.loadSetupPrefs(), { handSize: state.setupHandSize }));
          renderSetup();
        });
      });

      const chk = document.getElementById('chk-sydney-dingo');
      if (chk) {
        chk.addEventListener('change', function () {
          state.setupSydneyWithDingo = chk.checked;
          if (allowExtended) persistSetupPrefs();
        });
      }

      viewEl.querySelectorAll('[data-hand]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          state.setupHandSize = Number(btn.getAttribute('data-hand'));
          if (allowExtended) persistSetupPrefs();
          else storage.saveSetupPrefs(Object.assign(storage.loadSetupPrefs(), { handSize: state.setupHandSize }));
          renderSetup();
        });
      });

      document.getElementById('btn-setup-next').addEventListener('click', function () {
        sound.tap();
        state.setupStep = 2;
        renderSetup();
        window.scrollTo(0, 0);
      });
      return;
    }

    // Step 2: Players around the table (remembered in localStorage)
    const count = state.setupPlayerCount;
    let roleSummary = '';
    if (v === 'sydney') {
      roleSummary = t('roleSummarySydney');
    } else if (v === 'chameleon') {
      roleSummary =
        count === 4
          ? t('roleSummaryCham4')
          : t('roleSummaryChamMany', { guides: count - 2 });
    } else {
      roleSummary =
        count === 3
          ? t('roleSummaryStd3')
          : t('roleSummaryStdMany', { guides: count - 2 });
    }

    const singleSeeker = count === 3 || (v === 'chameleon' && count === 4);
    let playersHtml = '';
    for (let i = 0; i < count; i++) {
      let roleHint = t('roleGuide');
      let isSeeker = false;
      if (v === 'sydney') {
        roleHint = t('roleParticipant');
      } else if (singleSeeker) {
        isSeeker = i === 0;
        roleHint = isSeeker ? t('roleSeekerToken') : t('roleGuide');
      } else {
        isSeeker = i <= 1;
        roleHint = i === 0 ? t('roleSeeker1') : i === 1 ? t('roleSeeker2') : t('roleGuide');
      }

      playersHtml +=
        '<div class="player-row ' +
        (isSeeker ? 'is-seeker' : '') +
        '">' +
        '<span class="player-num tabular-nums">' +
        (i + 1) +
        '</span>' +
        '<div class="min-w-0" style="flex:1">' +
        '<input type="text" class="player-input" data-player-idx="' +
        i +
        '" value="' +
        esc(state.setupRoster[i] || '') +
        '" placeholder="' +
        esc(t('playerPlaceholder', { num: i + 1 })) +
        '" maxlength="24" />' +
        '<div class="player-role ' +
        (isSeeker ? 'seeker' : '') +
        '">' +
        esc(roleHint) +
        '</div>' +
        '</div>' +
        '</div>';
    }

    viewEl.innerHTML =
      '<main class="page page-3xl px-safe page-pad-lg">' +
      '<div class="stack-4 anim-slide-right">' +
      '<div class="step-header">' +
      '<h1 class="page-h1">' +
      esc(t('setupStep2Title')) +
      '</h1>' +
      '<span class="step-counter tabular-nums">2 / 2</span>' +
      '</div>' +
      '<div class="counter-card">' +
      '<div class="counter-left">' +
      '<div class="icon-badge-sm badge-pond">' +
      icon('users', 'ico-5') +
      '</div>' +
      '<div class="counter-role-text min-w-0">' +
      esc(roleSummary) +
      '</div>' +
      '</div>' +
      '<div class="counter-controls">' +
      '<button type="button" id="btn-p-dec" class="counter-btn" aria-label="' +
      esc(t('ariaDecrease')) +
      '"' +
      (count <= minPlayers ? ' disabled' : '') +
      '>' +
      icon('minus', 'ico-4') +
      '</button>' +
      '<span class="counter-val tabular-nums">' +
      count +
      '</span>' +
      '<button type="button" id="btn-p-inc" class="counter-btn" aria-label="' +
      esc(t('ariaIncrease')) +
      '"' +
      (count >= maxPlayers ? ' disabled' : '') +
      '>' +
      icon('plus', 'ico-4') +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="grid-1-sm-2">' +
      playersHtml +
      '</div>' +
      '</div>' +
      '<div class="bottom-bar px-safe pb-safe">' +
      '<div class="bottom-bar-inner page-3xl">' +
      '<button type="button" id="btn-setup-back" class="btn btn-outline">' +
      esc(t('btnBack')) +
      '</button>' +
      '<button type="button" id="btn-setup-launch" class="btn btn-flex btn-ochre">' +
      '<span>' +
      esc(t('btnDealCards')) +
      '</span>' +
      icon('arrowRight', 'ico-5') +
      '</button>' +
      '</div>' +
      '</div>' +
      '</main>';

    document.getElementById('btn-p-dec').addEventListener('click', function () {
      const next = Math.max(minPlayers, state.setupPlayerCount - 1);
      if (next === state.setupPlayerCount) return;
      sound.tap();
      state.setupPlayerCount = next;
      persistPlayers();
      renderSetup();
    });

    document.getElementById('btn-p-inc').addEventListener('click', function () {
      const next = Math.min(maxPlayers, state.setupPlayerCount + 1);
      if (next === state.setupPlayerCount) return;
      sound.tap();
      state.setupPlayerCount = next;
      persistPlayers();
      renderSetup();
    });

    viewEl.querySelectorAll('[data-player-idx]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const idx = Number(inp.getAttribute('data-player-idx'));
        state.setupRoster[idx] = inp.value;
        persistPlayers();
      });
    });

    document.getElementById('btn-setup-back').addEventListener('click', function () {
      sound.tap();
      state.setupStep = 1;
      renderSetup();
    });

    document.getElementById('btn-setup-launch').addEventListener('click', function () {
      sound.cardFlip();
      const lang = getLang();
      const cleaned = [];
      for (let i = 0; i < state.setupPlayerCount; i++) {
        const val = (state.setupRoster[i] || '').trim() || t('playerPlaceholder', { num: i + 1 });
        cleaned.push(val);
        state.setupRoster[i] = val;
      }
      persistPlayers();
      if (state.setupTarget === 'digital') persistSetupPrefs();

      if (state.setupTarget === 'digital') {
        const created = engine.createDigitalGame({
          variant: state.setupVariant,
          sydneyWithDingo: state.setupSydneyWithDingo,
          handSize: state.setupHandSize,
          playerNames: cleaned,
          customNouns: state.customNouns,
          lang,
        });
        state.selectedCardIdx = null;
        state.selectedSlotsToEliminate = [];
        state.sydneySelection = created.guideIndices.slice(0, 3);
        state.accusedGuideIdx = null;
        persistDigital(created);
        persistRoute('digital-game');
      } else {
        const paperVariant = state.setupVariant === 'dingo' ? 'dingo' : 'koala';
        const createdPaper = engine.createPaperModeState({
          variant: paperVariant,
          handSize: state.setupHandSize,
          playerNames: cleaned,
          customNouns: state.customNouns,
          lang,
        });
        state.paperRevealHand = false;
        state.paperDrawnExtraWord = null;
        persistPaper(createdPaper);
        persistRoute('paper-mode');
      }
      render();
      window.scrollTo(0, 0);
    });
  }

  /* ==================== DIGITAL GAME FLOW ==================== */
  function renderDigital() {
    const g = state.digitalGame;
    if (!g) {
      persistRoute('home');
      render();
      return;
    }

    const lang = getLang();
    const isDingoStyle = g.variant === 'dingo' || (g.variant === 'sydney' && g.sydneyWithDingo);
    const isChameleonMode = g.variant === 'chameleon';
    const currentGuideIdx = g.guideIndices[g.currentGuidePointer];
    const currentGuide = g.players[currentGuideIdx];
    const isCurrentGuideChameleon = isChameleonMode && g.chameleonIndex === currentGuideIdx;
    const secretSlotObj = g.board.find(function (s) {
      return s.slotNumber === g.secretSlot;
    });
    const seekerNames = g.seekerIndices.map(function (i) {
      return g.players[i].name;
    });
    const guideNames = g.guideIndices.map(function (i) {
      return g.players[i].name;
    });

    // 0. Sydney pick guides
    if (g.screen === 'sydney-pick-guides') {
      const sel = state.sydneySelection;
      viewEl.innerHTML =
        '<main class="page page-3xl px-safe page-pad stack-35 anim-screen">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
        '<div>' +
        '<h1 class="font-display" style="font-size:1.25rem;font-weight:700">' +
        esc(t('sydneyPickTitle')) +
        '</h1>' +
        '<span class="text-pond-dark font-semibold tabular-nums" style="font-size:0.75rem">' +
        esc(i18n.formatCardsEach(g.sydneyCurrentHandSize, lang)) +
        '</span>' +
        '</div>' +
        ui.platypusMascot('happy', 'mascot-12 shrink-0') +
        '</div>' +
        '<div class="sydney-grid">' +
        g.players
          .map(function (p, idx) {
            const chosen = sel.indexOf(idx) !== -1;
            return (
              '<button type="button" data-sydney-idx="' +
              idx +
              '" class="sydney-btn ' +
              (chosen ? 'chosen' : '') +
              '">' +
              '<span class="truncate">' +
              esc(p.name) +
              '</span>' +
              '<span class="sydney-check text-ochre-dark shrink-0" style="display:inline-flex">' +
              (chosen ? icon('check', 'ico-4') : '') +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-3xl">' +
        '<button type="button" id="btn-sydney-confirm" class="btn btn-full btn-ochre"' +
        (sel.length !== 3 ? ' disabled' : '') +
        '>' +
        '<span id="sydney-count-lbl">' +
        esc(t('sydneyPickedCount', { count: sel.length })) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-sydney-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = Number(btn.getAttribute('data-sydney-idx'));
          sound.tap();
          const pos = state.sydneySelection.indexOf(idx);
          if (pos !== -1) {
            state.sydneySelection.splice(pos, 1);
          } else if (state.sydneySelection.length < 3) {
            state.sydneySelection.push(idx);
          }
          // Targeted DOM update without replaying anim-screen
          viewEl.querySelectorAll('[data-sydney-idx]').forEach(function (el) {
            const i = Number(el.getAttribute('data-sydney-idx'));
            const isChosen = state.sydneySelection.indexOf(i) !== -1;
            el.classList.toggle('chosen', isChosen);
            const chk = el.querySelector('.sydney-check');
            if (chk) chk.innerHTML = isChosen ? icon('check', 'ico-4') : '';
          });
          const confirmBtn = document.getElementById('btn-sydney-confirm');
          const countLbl = document.getElementById('sydney-count-lbl');
          if (confirmBtn) confirmBtn.disabled = state.sydneySelection.length !== 3;
          if (countLbl) {
            countLbl.textContent = t('sydneyPickedCount', { count: state.sydneySelection.length });
          }
        });
      });

      document.getElementById('btn-sydney-confirm').addEventListener('click', function () {
        if (state.sydneySelection.length !== 3) return;
        sound.cardFlip();
        persistDigital(engine.assignSydneyGuides(g, state.sydneySelection, lang));
        render();
      });
      return;
    }

    // 1. Board review
    if (g.screen === 'board-review') {
      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-3 anim-screen">' +
        '<div class="roles-strip">' +
        '<div class="min-w-0 truncate"><span class="text-ochre-dark font-bold">' +
        esc(t('seekersLabel')) +
        '</span><span class="font-semibold">' +
        esc(seekerNames.join(', ')) +
        '</span></div>' +
        '<div class="min-w-0 truncate"><span class="text-pond-dark font-bold">' +
        esc(t('guidesLabel')) +
        '</span><span class="font-semibold">' +
        esc(guideNames.join(', ')) +
        '</span></div>' +
        '</div>' +
        '<div class="board-grid">' +
        g.board
          .map(function (slot) {
            return (
              '<button type="button" data-swap-slot="' +
              slot.slotNumber +
              '" class="noun-card">' +
              '<div class="noun-card-head">' +
              '<span class="noun-card-num tabular-nums">' +
              slot.slotNumber +
              '</span>' +
              '<span style="color:rgba(217,115,6,0.65);display:inline-flex">' +
              icon('refreshCw', 'ico-35') +
              '</span>' +
              '</div>' +
              '<div class="noun-card-word">' +
              esc(slot.word) +
              '</div>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:0.25rem;text-align:center">' +
        ui.pondStrip('pond-strip') +
        '<span style="font-size:0.6875rem;color:var(--slate-400)">' +
        esc(isChameleonMode ? t('boardHintChameleon') : t('boardHintSwap')) +
        '</span>' +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-board-next" class="btn btn-full ' +
        (isChameleonMode ? 'btn-emerald' : 'btn-ochre') +
        '">' +
        '<span>' +
        esc(isChameleonMode ? t('btnToFirstGuide') : t('btnDrawSecret')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-swap-slot]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.cardFlip();
          const slotNum = Number(btn.getAttribute('data-swap-slot'));
          persistDigital(engine.swapBoardWord(g, slotNum));
          renderDigital();
        });
      });

      document.getElementById('btn-board-next').addEventListener('click', function () {
        sound.tap();
        persistDigital(
          Object.assign({}, g, {
            screen: isChameleonMode ? 'guide-gate' : 'secret-gate',
          })
        );
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 2. Secret gate (hold-to-peek)
    if (g.screen === 'secret-gate') {
      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad secret-center stack-4 anim-screen">' +
        '<div>' +
        '<h1 class="page-h1">' +
        esc(t('secretOnlyGuides')) +
        '</h1>' +
        '<p class="text-muted" style="font-size:0.75rem;margin-top:0.25rem">' +
        esc(t('secretNotLooking', { names: seekerNames.join(', ') })) +
        '</p>' +
        '</div>' +
        '<button type="button" id="secret-hold-card" class="secret-card">' +
        '<span id="secret-top-lbl" style="font-size:0.75rem;font-weight:600;opacity:0.85">' +
        esc(t('card1to8')) +
        '</span>' +
        '<div id="secret-mid" style="display:flex;flex-direction:column;align-items:center;gap:0.5rem">' +
        ui.platypusMascot('cape', 'mascot-28') +
        '<span class="text-ochre-dark font-semibold" style="font-size:0.75rem">' +
        esc(t('holdToSee')) +
        '</span>' +
        '</div>' +
        '<span id="secret-bot-lbl" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;font-weight:600;z-index:2">' +
        icon('eye', 'ico-4') +
        '<span>' +
        esc(t('holdCard')) +
        '</span>' +
        '</span>' +
        '<div id="secret-peek-wrap"></div>' +
        '</button>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-to-guide" class="btn btn-full btn-ink">' +
        '<span>' +
        esc(t('btnToGuide')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      const cardEl = document.getElementById('secret-hold-card');
      const topLbl = document.getElementById('secret-top-lbl');
      const midEl = document.getElementById('secret-mid');
      const botLbl = document.getElementById('secret-bot-lbl');
      const peekWrap = document.getElementById('secret-peek-wrap');

      bindHoldPeek(cardEl, function (isHolding) {
        if (isHolding) {
          topLbl.textContent = t('secretWordTitle');
          midEl.innerHTML =
            '<div class="secret-big-num tabular-nums">' +
            g.secretSlot +
            '</div>' +
            '<div class="secret-word">' +
            esc(secretSlotObj.word) +
            '</div>';
          botLbl.innerHTML = icon('eyeOff', 'ico-4') + '<span>' + esc(t('releaseToHide')) + '</span>';
          peekWrap.innerHTML = ui.peekingPlatypus('peeking-abs');
        } else {
          topLbl.textContent = t('card1to8');
          midEl.innerHTML =
            ui.platypusMascot('cape', 'mascot-28') +
            '<span class="text-ochre-dark font-semibold" style="font-size:0.75rem">' +
            esc(t('holdToSee')) +
            '</span>';
          botLbl.innerHTML = icon('eye', 'ico-4') + '<span>' + esc(t('holdCard')) + '</span>';
          peekWrap.innerHTML = '';
        }
      });

      document.getElementById('btn-to-guide').addEventListener('click', function () {
        sound.tap();
        persistDigital(Object.assign({}, g, { screen: 'guide-gate' }));
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 3. Guide gate
    if (g.screen === 'guide-gate') {
      const miniBoardHtml = g.board
        .map(function (slot) {
          return (
            '<div class="mini-slot truncate ' +
            (slot.eliminated ? 'eliminated' : '') +
            '">' +
            '<span class="font-mono text-ochre-dark tabular-nums" style="margin-right:0.25rem">' +
            slot.slotNumber +
            '.</span>' +
            esc(slot.word) +
            '</div>'
          );
        })
        .join('');

      const holdLabel = t('holdIAm', { name: currentGuide.name });

      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div class="panel panel-border-2 panel-pond" style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="text-pond-dark font-bold" style="font-size:0.75rem">' +
        esc(isChameleonMode ? t('guideTurnPrivate') : t('guideTurnLabel')) +
        '</div>' +
        '<h1 class="page-h1-xl truncate">' +
        esc(currentGuide.name) +
        '</h1>' +
        '<p class="text-muted" style="font-size:0.75rem">' +
        esc(t('passPhoneTo', { name: currentGuide.name })) +
        '</p>' +
        '</div>' +
        ui.platypusMascot(isChameleonMode ? 'chameleon' : 'default', 'mascot-24 shrink-0') +
        '</div>' +
        (g.lastGuidePassed
          ? '<div class="notice-ochre">' + esc(t('lastGuidePassedNotice')) + '</div>'
          : '') +
        '<div class="mini-board-grid" style="opacity:0.88">' +
        miniBoardHtml +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-hold-guide" class="hold-btn">' +
        '<span class="hold-btn-fill"></span>' +
        '<span class="hold-btn-content">' +
        icon('fingerprint', 'ico-5') +
        '<span class="hold-btn-label">' +
        esc(holdLabel) +
        '</span>' +
        '</span>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      bindHoldConfirm(document.getElementById('btn-hold-guide'), {
        label: holdLabel,
        holdingLabel: t('holdingOpenCards'),
        onComplete: function () {
          state.selectedCardIdx = null;
          persistDigital(Object.assign({}, g, { screen: 'guide-turn' }));
          render();
          window.scrollTo(0, 0);
        },
      });
      return;
    }

    // 4. Guide turn
    if (g.screen === 'guide-turn') {
      const targetHtml = isCurrentGuideChameleon
        ? '<section class="chameleon-banner">' +
          '<div class="min-w-0">' +
          '<div style="font-size:0.6875rem;font-weight:700;color:#D1FAE5;display:flex;align-items:center;gap:0.25rem">' +
          icon('shieldAlert', 'ico-35') +
          '<span>' +
          esc(t('youAreChameleon')) +
          '</span>' +
          '</div>' +
          '<div class="font-display font-bold" style="font-size:0.9375rem;line-height:1.25;margin-top:0.125rem">' +
          esc(t('chameleonAdvice')) +
          '</div>' +
          '</div>' +
          ui.platypusMascot('chameleon', 'mascot-12 shrink-0') +
          '</section>'
        : '<section class="target-banner">' +
          '<div class="min-w-0" style="display:flex;align-items:baseline;gap:0.5rem">' +
          '<span class="font-mono text-ochre-dark tabular-nums shrink-0" style="font-weight:800;font-size:1rem">#' +
          g.secretSlot +
          '</span>' +
          '<span class="font-display truncate" style="font-size:1.1875rem;font-weight:800">' +
          esc(secretSlotObj.word) +
          '</span>' +
          '</div>' +
          '<span class="text-ochre-dark font-semibold shrink-0" style="font-size:0.75rem">' +
          esc(currentGuide.name) +
          '</span>' +
          '</section>';

      const boardHtml = g.board
        .map(function (slot) {
          const hl = !isCurrentGuideChameleon && slot.slotNumber === g.secretSlot;
          const cls = slot.eliminated ? 'eliminated' : hl ? 'secret-hl' : '';
          return (
            '<div class="mini-slot truncate ' +
            cls +
            '">' +
            '<span class="font-mono tabular-nums" style="margin-right:0.25rem;opacity:0.6">' +
            slot.slotNumber +
            '.</span>' +
            esc(slot.word) +
            '</div>'
          );
        })
        .join('');

      const cluesLineHtml =
        g.currentClues.length > 0
          ? '<div class="truncate" style="font-size:0.75rem;color:var(--slate-500);padding:0 0.125rem">' +
            esc(t('cluesPrefix')) +
            '<span class="font-semibold text-pond-dark">' +
            esc(
              g.currentClues
                .map(function (c) {
                  return c.word;
                })
                .join(' · ')
            ) +
            '</span></div>'
          : '';

      const handHtml = currentGuide.hand
        .map(function (adj, idx) {
          const sel = state.selectedCardIdx === idx;
          return (
            '<button type="button" data-card-idx="' +
            idx +
            '" class="adj-card ' +
            (sel ? 'selected' : '') +
            '">' +
            esc(adj) +
            '</button>'
          );
        })
        .join('');

      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-25 anim-screen">' +
        targetHtml +
        '<section class="mini-board-grid">' +
        boardHtml +
        '</section>' +
        cluesLineHtml +
        '<section class="adj-grid">' +
        handHtml +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-guide-pass" class="btn btn-outline"' +
        (g.lastGuidePassed || g.guideIndices.length < 2 ? ' disabled' : '') +
        '>' +
        icon('skipForward', 'ico-4') +
        '<span>' +
        esc(t('btnPass')) +
        '</span>' +
        '</button>' +
        '<button type="button" id="btn-guide-play" class="btn btn-flex btn-pond"' +
        (state.selectedCardIdx === null ? ' disabled' : '') +
        '>' +
        '<span>' +
        esc(t('btnPlayClue')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-card-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          const idx = Number(btn.getAttribute('data-card-idx'));
          state.selectedCardIdx = state.selectedCardIdx === idx ? null : idx;
          viewEl.querySelectorAll('[data-card-idx]').forEach(function (el) {
            const i = Number(el.getAttribute('data-card-idx'));
            el.classList.toggle('selected', i === state.selectedCardIdx);
          });
          document.getElementById('btn-guide-play').disabled = state.selectedCardIdx === null;
        });
      });

      document.getElementById('btn-guide-pass').addEventListener('click', function () {
        if (g.lastGuidePassed || g.guideIndices.length < 2) return;
        sound.tap();
        state.selectedCardIdx = null;
        persistDigital(engine.passGuideTurn(g));
        render();
        window.scrollTo(0, 0);
      });

      document.getElementById('btn-guide-play').addEventListener('click', function () {
        if (state.selectedCardIdx === null) return;
        sound.clueReveal();
        const next = engine.playGuideClue(g, state.selectedCardIdx, lang);
        state.selectedCardIdx = null;
        persistDigital(next);
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 5. Clue announcement
    if (g.screen === 'clue-announcement' && g.lastClue) {
      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div class="clue-hero anim-clue-pop">' +
        '<div class="min-w-0 stack-2" style="z-index:2">' +
        '<div style="font-size:0.75rem;font-weight:700;opacity:0.85">' +
        esc(t('clueFrom', { name: g.lastClue.guideName })) +
        '</div>' +
        '<div class="clue-hero-title">' +
        esc(t('clueHeroPhrase', { word: g.lastClue.word.toLowerCase() })) +
        '</div>' +
        '<div style="font-size:0.75rem;opacity:0.88;padding-top:0.25rem">' +
        esc(t('seekersTurnOf', { names: seekerNames.join(', ') })) +
        '</div>' +
        '</div>' +
        ui.platypusMascot('happy', 'mascot-24 shrink-0') +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-to-seekers" class="btn btn-full btn-ochre">' +
        '<span>' +
        esc(t('btnEliminate')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-to-seekers').addEventListener('click', function () {
        sound.tap();
        state.selectedSlotsToEliminate = [];
        persistDigital(Object.assign({}, g, { screen: 'seekers-turn' }));
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 6. Seekers turn
    if (g.screen === 'seekers-turn') {
      const openSlots = g.board.filter(function (s) {
        return !s.eliminated;
      });
      const maxCanEliminate = Math.min(2, openSlots.length - 1);

      const cluesHtml = g.currentClues
        .map(function (clue, idx) {
          const isLatest = idx === g.currentClues.length - 1;
          return (
            '<span class="' +
            (isLatest ? 'clue-latest' : 'clue-prev') +
            '">' +
            esc(clue.word) +
            (idx < g.currentClues.length - 1 ? ' ·' : '') +
            '</span>'
          );
        })
        .join('');

      const boardHtml = g.board
        .map(function (slot) {
          if (slot.eliminated) {
            return (
              '<div class="noun-card-eliminated">' +
              '<span class="font-mono font-bold tabular-nums" style="font-size:0.75rem">' +
              slot.slotNumber +
              '</span>' +
              '<div class="word-strike">' +
              esc(slot.word) +
              '</div>' +
              '</div>'
            );
          }
          const isSel = state.selectedSlotsToEliminate.indexOf(slot.slotNumber) !== -1;
          return (
            '<button type="button" data-elim-slot="' +
            slot.slotNumber +
            '" class="noun-card ' +
            (isSel ? 'noun-card-selected' : '') +
            '">' +
            '<div class="noun-card-head">' +
            '<span class="noun-card-num tabular-nums">' +
            slot.slotNumber +
            '</span>' +
            '<span class="elim-x text-red" style="display:inline-flex">' +
            (isSel ? icon('xCircle', 'ico-4') : '') +
            '</span>' +
            '</div>' +
            '<div class="noun-card-word">' +
            esc(slot.word) +
            '</div>' +
            '</button>'
          );
        })
        .join('');

      const selCount = state.selectedSlotsToEliminate.length;

      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-3 anim-screen">' +
        '<section class="clues-strip">' +
        '<div class="clues-words">' +
        cluesHtml +
        '</div>' +
        ui.platypusMascot('detective', 'mascot-10 shrink-0') +
        '</section>' +
        '<section class="board-grid">' +
        boardHtml +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-elim-confirm" class="btn btn-full btn-ink"' +
        (selCount < 1 ? ' disabled' : '') +
        '>' +
        '<span id="elim-btn-lbl">' +
        esc(selCount === 0 ? t('btnSelect1to2') : t('btnKookaburra', { count: selCount })) +
        '</span>' +
        '<span id="elim-btn-ico" style="display:inline-flex">' +
        (selCount > 0 ? icon('arrowRight', 'ico-5') : '') +
        '</span>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-elim-slot]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          const num = Number(btn.getAttribute('data-elim-slot'));
          const prev = state.selectedSlotsToEliminate;
          const pos = prev.indexOf(num);
          if (pos !== -1) {
            prev.splice(pos, 1);
          } else if (prev.length >= maxCanEliminate) {
            prev.shift();
            prev.push(num);
          } else {
            prev.push(num);
          }
          // Targeted DOM update without replaying anim-screen
          viewEl.querySelectorAll('[data-elim-slot]').forEach(function (el) {
            const n = Number(el.getAttribute('data-elim-slot'));
            const isSel = state.selectedSlotsToEliminate.indexOf(n) !== -1;
            el.classList.toggle('noun-card-selected', isSel);
            const xEl = el.querySelector('.elim-x');
            if (xEl) xEl.innerHTML = isSel ? icon('xCircle', 'ico-4') : '';
          });
          const cnt = state.selectedSlotsToEliminate.length;
          const confirmBtn = document.getElementById('btn-elim-confirm');
          const lbl = document.getElementById('elim-btn-lbl');
          const ico = document.getElementById('elim-btn-ico');
          if (confirmBtn) confirmBtn.disabled = cnt < 1;
          if (lbl) lbl.textContent = cnt === 0 ? t('btnSelect1to2') : t('btnKookaburra', { count: cnt });
          if (ico) ico.innerHTML = cnt > 0 ? icon('arrowRight', 'ico-5') : '';
        });
      });

      document.getElementById('btn-elim-confirm').addEventListener('click', function () {
        if (state.selectedSlotsToEliminate.length < 1) return;
        const next = engine.eliminateNouns(g, state.selectedSlotsToEliminate);
        if (next.screen === 'round-result') {
          if (next.lastRoundWon) sound.roundWin();
          else sound.roundLose();
        } else if (next.screen === 'chameleon-vote') {
          sound.clueReveal();
          state.accusedGuideIdx = null;
        } else {
          sound.kookaburra();
        }
        state.selectedSlotsToEliminate = [];
        persistDigital(next);
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 6.5 Chameleon vote
    if (g.screen === 'chameleon-vote') {
      const guidesHtml = g.guideIndices
        .map(function (playerIdx) {
          const player = g.players[playerIdx];
          const cluesByGuide = g.currentClues.filter(function (c) {
            return c.guideIndex === playerIdx;
          });
          const sel = state.accusedGuideIdx === playerIdx;
          return (
            '<button type="button" data-accuse-idx="' +
            playerIdx +
            '" class="vote-card ' +
            (sel ? 'selected' : '') +
            '">' +
            '<div class="min-w-0">' +
            '<div class="variant-title">' +
            esc(player.name) +
            '</div>' +
            '<div class="text-pond-dark font-semibold" style="font-size:0.75rem;margin-top:0.125rem">' +
            (cluesByGuide.length > 0
              ? esc(
                  cluesByGuide
                    .map(function (c) {
                      return c.word;
                    })
                    .join(' · ')
                )
              : esc(t('guidePassedNoClue'))) +
            '</div>' +
            '</div>' +
            '<div class="radio-dot ' +
            (sel ? 'checked' : '') +
            '">' +
            (sel ? icon('check', 'ico-35') : '') +
            '</div>' +
            '</button>'
          );
        })
        .join('');

      viewEl.innerHTML =
        '<main class="page page-2xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<section class="panel panel-emerald" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="font-bold ' +
        (g.pendingWordFound ? 'text-emerald' : 'text-red') +
        '" style="font-size:0.75rem">' +
        esc(
          g.pendingWordFound
            ? t('chameleonWordFound', { word: secretSlotObj.word })
            : t('chameleonWordLost', { word: secretSlotObj.word })
        ) +
        '</div>' +
        '<h1 class="font-display" style="font-size:1.375rem;font-weight:800">' +
        esc(t('whoWasChameleon')) +
        '</h1>' +
        '<p class="text-muted" style="font-size:0.75rem">' +
        esc(t('chameleonVoteHint')) +
        '</p>' +
        '</div>' +
        ui.platypusMascot('chameleon', 'mascot-18 shrink-0') +
        '</section>' +
        '<div class="stack-25">' +
        guidesHtml +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-2xl">' +
        '<button type="button" id="btn-vote-reveal" class="btn btn-full btn-emerald"' +
        (state.accusedGuideIdx === null ? ' disabled' : '') +
        '>' +
        '<span>' +
        esc(t('btnRevealChameleon')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-accuse-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          state.accusedGuideIdx = Number(btn.getAttribute('data-accuse-idx'));
          // Targeted DOM update without replaying anim-screen
          viewEl.querySelectorAll('[data-accuse-idx]').forEach(function (el) {
            const idx = Number(el.getAttribute('data-accuse-idx'));
            const isSel = state.accusedGuideIdx === idx;
            el.classList.toggle('selected', isSel);
            const dot = el.querySelector('.radio-dot');
            if (dot) {
              dot.classList.toggle('checked', isSel);
              dot.innerHTML = isSel ? icon('check', 'ico-35') : '';
            }
          });
          document.getElementById('btn-vote-reveal').disabled = state.accusedGuideIdx === null;
        });
      });

      document.getElementById('btn-vote-reveal').addEventListener('click', function () {
        if (state.accusedGuideIdx === null) return;
        const next = engine.resolveChameleonVote(g, state.accusedGuideIdx);
        const latest = next.history[next.history.length - 1];
        if (latest && latest.pointsEarned > 0) sound.roundWin();
        else sound.roundLose();
        state.accusedGuideIdx = null;
        persistDigital(next);
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 7. Round result (with explicit 2-part Chameleon breakdown)
    if (g.screen === 'round-result') {
      const latestSummary = g.history[g.history.length - 1];
      const won = g.lastRoundWon === true;
      const points = latestSummary ? latestSummary.pointsEarned : won ? 1 : 0;
      const isFinal =
        (isDingoStyle && !won) ||
        (!isDingoStyle && g.maxRounds !== null && g.roundNumber >= g.maxRounds);

      const wordFound = latestSummary ? Boolean(latestSummary.won) : won;
      const chamCaught = latestSummary ? Boolean(latestSummary.chameleonCaught) : false;

      let titleText = '';
      if (isChameleonMode) {
        if (wordFound && chamCaught) titleText = t('resPerfectRound');
        else if (wordFound && !chamCaught) titleText = t('resPartialWordOnly');
        else if (!wordFound && chamCaught) titleText = t('resPartialChamOnly');
        else titleText = t('resRoundFailed');
      } else {
        titleText = won ? t('resPlatypusFound') : t('resThatWasPlatypus');
      }

      const mascotVar = isChameleonMode
        ? points === 2
          ? 'happy'
          : chamCaught
          ? 'detective'
          : wordFound
          ? 'chameleon'
          : 'oops'
        : won
        ? 'happy'
        : 'oops';

      const chameleonBreakdownHtml =
        isChameleonMode && latestSummary
          ? '<section class="breakdown-card">' +
            '<div class="breakdown-row">' +
            '<div class="min-w-0">' +
            '<div class="text-muted" style="font-size:0.6875rem;font-weight:600">' +
            esc(t('breakdownWordLabel')) +
            '</div>' +
            '<div class="font-display font-bold truncate">#' +
            g.secretSlot +
            ' ' +
            esc(secretSlotObj.word) +
            '</div>' +
            '</div>' +
            '<span class="breakdown-badge ' +
            (wordFound ? 'win' : 'lose') +
            '">' +
            esc(wordFound ? t('breakdownWordFound') : t('breakdownWordLost')) +
            '</span>' +
            '</div>' +
            '<div class="breakdown-row">' +
            '<div class="min-w-0">' +
            '<div class="text-muted" style="font-size:0.6875rem;font-weight:600">' +
            esc(t('breakdownChamLabel')) +
            '</div>' +
            '<div class="font-display font-bold truncate">' +
            esc(latestSummary.chameleonName || '—') +
            '</div>' +
            (!chamCaught && latestSummary.accusedName
              ? '<div class="text-muted truncate" style="font-size:0.75rem">' +
                esc(t('breakdownAccused', { name: latestSummary.accusedName })) +
                '</div>'
              : '') +
            '</div>' +
            '<span class="breakdown-badge ' +
            (chamCaught ? 'win' : 'lose') +
            '">' +
            esc(chamCaught ? t('breakdownChamCaught') : t('breakdownChamEscaped')) +
            '</span>' +
            '</div>' +
            '</section>'
          : '';

      const cluesListHtml = g.currentClues
        .map(function (clue) {
          const fromChameleon = isChameleonMode && g.chameleonIndex === clue.guideIndex;
          return (
            '<div class="list-row">' +
            '<span class="font-semibold text-pond-dark">' +
            esc(clue.word) +
            '</span>' +
            '<span class="' +
            (fromChameleon ? 'font-bold text-emerald' : 'text-muted') +
            '" style="font-size:0.75rem">' +
            esc(clue.guideName) +
            (fromChameleon ? esc(t('chameleonTag')) : '') +
            '</span>' +
            '</div>'
          );
        })
        .join('');

      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-35 anim-screen" style="position:relative">' +
        (points > 0 ? ui.victoryBurst() : '') +
        '<section class="panel panel-border-2" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="font-bold ' +
        (points > 0 ? 'text-emerald' : 'text-red') +
        '" style="font-size:0.75rem">' +
        esc(i18n.formatPoints(points, lang)) +
        '</div>' +
        '<h1 class="page-h1">' +
        esc(titleText) +
        '</h1>' +
        (!isChameleonMode
          ? '<div class="font-display font-bold text-ochre-dark" style="font-size:1.125rem">#' +
            g.secretSlot +
            ' ' +
            esc(secretSlotObj.word) +
            '</div>'
          : '') +
        '</div>' +
        ui.platypusMascot(mascotVar, 'mascot-22 shrink-0') +
        '</section>' +
        chameleonBreakdownHtml +
        '<section class="list-card">' +
        cluesListHtml +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-next-round" class="btn btn-full btn-ochre">' +
        '<span>' +
        esc(isFinal ? t('btnGameSummary') : t('btnNextRound', { round: g.roundNumber + 1 })) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-next-round').addEventListener('click', function () {
        sound.cardFlip();
        const next = engine.advanceToNextRound(g, lang);
        if (next.screen === 'sydney-pick-guides' && next.roundNumber > 1) {
          state.sydneySelection = [];
        }
        if (next.screen === 'game-over' && isDingoStyle) {
          recordDingo(next.score);
        }
        persistDigital(next);
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 8. Game over
    if (g.screen === 'game-over') {
      const scoreText = isDingoStyle
        ? String(g.score)
        : isChameleonMode
        ? g.score + ' / ' + (g.maxRounds || 4) * 2
        : g.score + ' / ' + g.maxRounds;
      const desc = isDingoStyle
        ? i18n.getDingoRating(g.score, lang)
        : isChameleonMode
        ? i18n.getChameleonRating(g.score, lang)
        : i18n.getKoalaRating(g.score, lang).description;

      const historyHtml = g.history
        .map(function (item) {
          return (
            '<div class="panel" style="padding:0.75rem 1rem;border-radius:1rem">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
            '<span class="font-display font-bold truncate" style="font-size:0.875rem">' +
            item.roundNumber +
            '. ' +
            esc(item.secretWord) +
            '</span>' +
            '<span class="font-bold shrink-0 ' +
            (item.pointsEarned > 0 ? 'text-emerald' : 'text-red') +
            '" style="font-size:0.75rem">+' +
            item.pointsEarned +
            '</span>' +
            '</div>' +
            (item.chameleonName
              ? '<div class="font-semibold text-emerald" style="font-size:0.6875rem;margin-top:0.25rem">' +
                esc(t('chameleonHistoryLabel', { name: item.chameleonName })) +
                esc(item.chameleonCaught ? t('chameleonCaughtTag') : t('chameleonEscapedTag')) +
                '</div>'
              : '') +
            '<div class="text-pond-dark font-semibold truncate" style="font-size:0.75rem;margin-top:0.25rem">' +
            (item.clues.length > 0
              ? esc(
                  item.clues
                    .map(function (c) {
                      return c.word;
                    })
                    .join(' · ')
                )
              : '—') +
            '</div>' +
            '</div>'
          );
        })
        .join('');

      viewEl.innerHTML =
        '<main class="page page-2xl px-safe page-pad-lg stack-35 anim-screen" style="position:relative">' +
        (g.score >= 2 ? ui.victoryBurst() : '') +
        '<section class="panel panel-border-2 panel-ochre" style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="font-display tabular-nums" style="font-size:2.25rem;font-weight:800;display:inline-flex;align-items:center;gap:0.5rem">' +
        '<span style="color:#F28C18;display:inline-flex">' +
        icon('trophy', 'ico-8') +
        '</span>' +
        '<span>' +
        esc(scoreText) +
        '</span>' +
        '</div>' +
        '<p class="text-muted" style="font-size:0.8125rem;line-height:1.4">' +
        esc(desc) +
        '</p>' +
        '</div>' +
        ui.platypusMascot(g.score >= 2 ? 'cape' : 'default', 'mascot-22 shrink-0') +
        '</section>' +
        '<section class="grid-1-sm-2">' +
        historyHtml +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-2xl">' +
        '<button type="button" id="btn-over-home" class="btn btn-outline">' +
        esc(t('btnHome')) +
        '</button>' +
        '<button type="button" id="btn-over-again" class="btn btn-flex btn-ochre">' +
        icon('rotateCcw', 'ico-4') +
        '<span>' +
        esc(t('btnPlayAgain')) +
        '</span>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-over-home').addEventListener('click', function () {
        sound.tap();
        persistDigital(null);
        persistRoute('home');
        render();
      });

      document.getElementById('btn-over-again').addEventListener('click', function () {
        sound.cardFlip();
        openSetup('digital');
      });
    }
  }

  /* ==================== PAPER MODE FLOW ==================== */
  function renderPaper() {
    const p = state.paperState;
    if (!p) {
      persistRoute('home');
      render();
      return;
    }

    const lang = getLang();
    const roles = engine.computeRolesForStandard(p.playerNames.length, p.seekerTokenIndex);
    const seekerNames = roles.seekerIndices.map(function (i) {
      return p.playerNames[i];
    });
    const guideNames = roles.guideIndices.map(function (i) {
      return p.playerNames[i];
    });

    // 1. Paper board
    if (p.screen === 'paper-board') {
      const changedHint = p.changedSlotHint || null;
      const boardHtml = p.board
        .map(function (word, idx) {
          const slotNum = idx + 1;
          const isUpd = changedHint === slotNum;
          return (
            '<button type="button" data-paper-swap="' +
            idx +
            '" class="noun-card ' +
            (isUpd ? 'noun-card-updated' : '') +
            '">' +
            '<div class="noun-card-head">' +
            '<span class="noun-card-num tabular-nums">' +
            slotNum +
            '</span>' +
            '<span style="color:rgba(217,115,6,0.65);display:inline-flex">' +
            icon('refreshCw', 'ico-35') +
            '</span>' +
            '</div>' +
            '<div class="noun-card-word">' +
            esc(word) +
            '</div>' +
            '</button>'
          );
        })
        .join('');

      const boardHintText =
        p.roundNumber === 1
          ? t('paperHintRound1')
          : changedHint
          ? t('paperHintNextRound', { slot: changedHint })
          : t('paperHintNextRoundGeneric');

      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-3 anim-screen">' +
        '<div class="roles-strip">' +
        '<div class="min-w-0 truncate"><span class="text-ochre-dark font-bold">' +
        esc(t('seekersLabel')) +
        '</span><span class="font-semibold">' +
        esc(seekerNames.join(', ')) +
        '</span></div>' +
        '<div class="min-w-0 truncate"><span class="text-pond-dark font-bold">' +
        esc(t('firstGuideLabel')) +
        '</span><span class="font-semibold">' +
        esc(guideNames[0]) +
        '</span></div>' +
        '</div>' +
        '<div class="board-grid">' +
        boardHtml +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:0.25rem;text-align:center">' +
        ui.pondStrip('pond-strip') +
        '<span style="font-size:0.6875rem;color:var(--slate-400)">' +
        esc(boardHintText) +
        '</span>' +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-paper-next" class="btn btn-full btn-pond">' +
        '<span>' +
        esc(p.roundNumber === 1 ? t('paperBtnDealAdj') : t('paperBtnToNumber')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-paper-swap]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.cardFlip();
          const slotIdx = Number(btn.getAttribute('data-paper-swap'));
          const nounBox = p.nounBox.slice();
          const reserve = p.reserve.slice();
          const replacement = nounBox.shift() || reserve.shift();
          if (!replacement) return;
          nounBox.push(p.board[slotIdx]);
          const board = p.board.map(function (w, i) {
            return i === slotIdx ? replacement : w;
          });
          persistPaper(Object.assign({}, p, { board, nounBox, reserve }));
          renderPaper();
        });
      });

      document.getElementById('btn-paper-next').addEventListener('click', function () {
        sound.tap();
        state.paperRevealHand = false;
        const nextScreen = p.roundNumber === 1 ? 'paper-hands' : 'paper-secret';
        persistPaper(Object.assign({}, p, { screen: nextScreen, activeHandIndex: 0 }));
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 2. Paper hands
    if (p.screen === 'paper-hands') {
      const activeHand = p.hands[p.activeHandIndex];
      const isLastPlayer = p.activeHandIndex >= p.hands.length - 1;
      const holdLabel = t('holdIAm', { name: activeHand.playerName });

      const bodyHtml = !state.paperRevealHand
        ? '<div class="panel panel-border-2 panel-pond stack-4">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
          '<div class="stack-2">' +
          '<div class="font-display font-bold" style="font-size:1.125rem">' +
          esc(t('paperPersonalWords', { count: p.handSize })) +
          '</div>' +
          '<p class="text-muted" style="font-size:0.75rem">' +
          esc(t('passPhoneTo', { name: activeHand.playerName })) +
          '</p>' +
          '</div>' +
          ui.platypusMascot('detective', 'mascot-20 shrink-0') +
          '</div>' +
          '<button type="button" id="btn-paper-hold-hand" class="hold-btn">' +
          '<span class="hold-btn-fill"></span>' +
          '<span class="hold-btn-content">' +
          icon('fingerprint', 'ico-5') +
          '<span class="hold-btn-label">' +
          esc(holdLabel) +
          '</span>' +
          '</span>' +
          '</button>' +
          '</div>'
        : '<div class="panel panel-border-2 panel-pond stack-3 anim-card-pop" style="padding:1rem">' +
          '<div class="home-grid" style="gap:0.5rem">' +
          activeHand.words
            .map(function (w, i) {
              return (
                '<div style="border-radius:0.75rem;background:var(--pond-soft);border:1px solid rgba(0,153,216,0.35);padding:0.625rem 0.75rem;display:flex;align-items:baseline;gap:0.375rem">' +
                '<span class="font-mono text-pond-dark tabular-nums" style="font-size:0.75rem">' +
                (i + 1) +
                '.</span>' +
                '<span class="font-display font-bold truncate" style="font-size:0.9375rem">' +
                esc(w) +
                '</span>' +
                '</div>'
              );
            })
            .join('') +
          '</div>' +
          '<button type="button" id="btn-paper-hide-hand" class="btn btn-full btn-sm" style="color:var(--slate-500)">' +
          icon('eyeOff', 'ico-4') +
          '<span>' +
          esc(t('paperHideList')) +
          '</span>' +
          '</button>' +
          '</div>';

      viewEl.innerHTML =
        '<main class="page page-2xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div class="step-header">' +
        '<h1 class="page-h1">' +
        esc(activeHand.playerName) +
        '</h1>' +
        '<span class="step-counter tabular-nums">' +
        (p.activeHandIndex + 1) +
        ' / ' +
        p.hands.length +
        '</span>' +
        '</div>' +
        bodyHtml +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-2xl">' +
        '<button type="button" id="btn-paper-next-player" class="btn btn-full btn-ink">' +
        '<span>' +
        esc(
          isLastPlayer
            ? t('paperBtnToSecret')
            : t('paperBtnNextPlayer', { name: p.hands[p.activeHandIndex + 1].playerName })
        ) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      if (!state.paperRevealHand) {
        bindHoldConfirm(document.getElementById('btn-paper-hold-hand'), {
          label: holdLabel,
          holdingLabel: t('holdingOpenList'),
          onComplete: function () {
            state.paperRevealHand = true;
            renderPaper();
          },
        });
      } else {
        document.getElementById('btn-paper-hide-hand').addEventListener('click', function () {
          state.paperRevealHand = false;
          renderPaper();
        });
      }

      document.getElementById('btn-paper-next-player').addEventListener('click', function () {
        sound.tap();
        state.paperRevealHand = false;
        const updatedHands = p.hands.map(function (h, i) {
          return i === p.activeHandIndex ? Object.assign({}, h, { viewed: true }) : h;
        });
        if (isLastPlayer) {
          persistPaper(Object.assign({}, p, { hands: updatedHands, screen: 'paper-secret' }));
        } else {
          persistPaper(
            Object.assign({}, p, {
              hands: updatedHands,
              activeHandIndex: p.activeHandIndex + 1,
            })
          );
        }
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 3. Paper secret + draw extra adjective
    if (p.screen === 'paper-secret') {
      const slotNum = p.secretSlot || 1;
      const secretWord = p.board[slotNum - 1];

      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div style="text-align:center;font-size:0.75rem;color:var(--slate-500)">' +
        esc(t('paperSeekersDontLook')) +
        '<strong style="color:var(--slate-700)">' +
        esc(seekerNames.join(', ')) +
        '</strong></div>' +
        '<button type="button" id="paper-secret-card" class="secret-card-wide">' +
        '<div id="paper-secret-left" style="text-align:left;z-index:2;min-width:0">' +
        '<div class="font-display font-bold" style="font-size:1.25rem">' +
        esc(t('paperSecretTitle')) +
        '</div>' +
        '<div class="text-ochre-dark font-semibold" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;margin-top:0.25rem">' +
        icon('eye', 'ico-4') +
        '<span>' +
        esc(t('paperSecretHold')) +
        '</span>' +
        '</div>' +
        '</div>' +
        '<div id="paper-secret-right" class="shrink-0">' +
        ui.platypusMascot('cape', 'mascot-20') +
        '</div>' +
        '</button>' +
        '<section class="panel stack-3" style="padding:1rem">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<span class="font-display font-bold" style="font-size:1rem">' +
        esc(t('paperDrawAdjTitle')) +
        '</span>' +
        '<button type="button" id="btn-paper-draw" class="btn btn-sm btn-pond">' +
        icon('plus', 'ico-4') +
        '<span>' +
        esc(t('paperDrawPlus1')) +
        '</span>' +
        '</button>' +
        '</div>' +
        (state.paperDrawnExtraWord
          ? '<div class="anim-card-pop" style="border-radius:1rem;background:var(--pond-soft);border:1px solid rgba(0,153,216,0.35);padding:0.75rem 1rem;display:flex;align-items:center;justify-content:space-between">' +
            '<span class="font-display font-bold text-pond-dark" style="font-size:1.125rem">' +
            esc(i18n.translateAdj(state.paperDrawnExtraWord, lang)) +
            '</span>' +
            '<button type="button" id="btn-paper-hide-extra" class="text-muted font-semibold" style="font-size:0.75rem;padding:0.25rem 0.5rem">' +
            esc(t('paperHide')) +
            '</button>' +
            '</div>'
          : '') +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-paper-end" class="btn btn-full btn-ink">' +
        '<span>' +
        esc(t('paperRoundEndBtn')) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      const secretCard = document.getElementById('paper-secret-card');
      const leftEl = document.getElementById('paper-secret-left');
      const rightEl = document.getElementById('paper-secret-right');

      bindHoldPeek(secretCard, function (isHolding) {
        if (isHolding) {
          leftEl.innerHTML =
            '<div style="display:flex;align-items:baseline;gap:0.875rem;min-width:0">' +
            '<span class="font-mono tabular-nums shrink-0" style="font-weight:800;font-size:3.75rem;line-height:1">' +
            slotNum +
            '</span>' +
            '<span class="font-display font-bold truncate" style="font-size:1.5rem">' +
            esc(secretWord) +
            '</span>' +
            '</div>';
          rightEl.innerHTML = ui.peekingPlatypus('peeking-abs');
        } else {
          leftEl.innerHTML =
            '<div class="font-display font-bold" style="font-size:1.25rem">' +
            esc(t('paperSecretTitle')) +
            '</div>' +
            '<div class="text-ochre-dark font-semibold" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;margin-top:0.25rem">' +
            icon('eye', 'ico-4') +
            '<span>' +
            esc(t('paperSecretHold')) +
            '</span>' +
            '</div>';
          rightEl.innerHTML = ui.platypusMascot('cape', 'mascot-20');
        }
      });

      document.getElementById('btn-paper-draw').addEventListener('click', function () {
        sound.cardFlip();
        let deck = p.adjectiveDeck.slice();
        if (deck.length === 0) deck = engine.shuffleArray(i18n.getAdjectives(lang));
        const word = deck.pop();
        state.paperDrawnExtraWord = word;
        persistPaper(Object.assign({}, p, { adjectiveDeck: deck }));
        renderPaper();
      });

      const hideExtra = document.getElementById('btn-paper-hide-extra');
      if (hideExtra) {
        hideExtra.addEventListener('click', function () {
          state.paperDrawnExtraWord = null;
          renderPaper();
        });
      }

      document.getElementById('btn-paper-end').addEventListener('click', function () {
        sound.tap();
        state.paperDrawnExtraWord = null;
        persistPaper(Object.assign({}, p, { screen: 'paper-round-end' }));
        render();
        window.scrollTo(0, 0);
      });
      return;
    }

    // 4. Paper round end
    if (p.screen === 'paper-round-end') {
      const slotNum = p.secretSlot || 1;
      const secretWord = p.board[slotNum - 1];

      function recordResult(won) {
        if (won) sound.roundWin();
        else sound.roundLose();

        const nextScore = won ? p.score + 1 : p.score;
        const nextHistory = p.history.concat([
          { roundNumber: p.roundNumber, secretWord: secretWord, won: won },
        ]);
        const isDingo = p.variant === 'dingo';
        const isFinished =
          (isDingo && !won) || (!isDingo && p.maxRounds !== null && p.roundNumber >= p.maxRounds);

        if (isFinished) {
          if (isDingo) recordDingo(nextScore);
          persistPaper(
            Object.assign({}, p, {
              score: nextScore,
              history: nextHistory,
              screen: 'paper-summary',
            })
          );
          render();
          window.scrollTo(0, 0);
          return;
        }

        const reserve = p.reserve.slice();
        let nounBox = p.nounBox.slice();
        let replacement = reserve.shift() || nounBox.shift();
        if (!replacement) {
          const onBoard = new Set(p.board);
          const baseNouns = i18n.getNouns(lang);
          const fresh = engine.shuffleArray(
            baseNouns.filter(function (w) {
              return !onBoard.has(w);
            })
          );
          replacement = fresh.shift() || baseNouns[0];
          nounBox = fresh;
        }

        const nextBoard = p.board.map(function (w, idx) {
          return idx === slotNum - 1 ? replacement : w;
        });
        const nextToken = engine.computeNextSeekerTokenIndex(
          p.variant,
          p.playerNames.length,
          p.seekerTokenIndex,
          roles.guideIndices[0]
        );

        persistPaper(
          Object.assign({}, p, {
            roundNumber: p.roundNumber + 1,
            score: nextScore,
            board: nextBoard,
            reserve: reserve,
            nounBox: nounBox,
            seekerTokenIndex: nextToken,
            secretSlot: engine.drawRandomSlotNumber(),
            changedSlotHint: slotNum,
            history: nextHistory,
            screen: 'paper-board',
          })
        );
        render();
        window.scrollTo(0, 0);
      }

      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div class="panel panel-border-2 panel-ochre" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="text-muted font-semibold" style="font-size:0.75rem">' +
        esc(t('paperRoundEndLabel')) +
        '</div>' +
        '<div class="font-display font-bold text-ochre-dark truncate" style="font-size:1.5rem">#' +
        slotNum +
        ' ' +
        esc(secretWord) +
        '</div>' +
        '</div>' +
        ui.platypusMascot('detective', 'mascot-20 shrink-0') +
        '</div>' +
        '<div class="paper-outcome-grid">' +
        '<button type="button" id="btn-paper-win" class="outcome-btn outcome-win">' +
        icon('check', 'ico-7') +
        '<span>' +
        esc(t('paperOutcomeWin')) +
        '</span>' +
        '</button>' +
        '<button type="button" id="btn-paper-lose" class="outcome-btn outcome-lose">' +
        icon('xCircle', 'ico-7') +
        '<span>' +
        esc(t('paperOutcomeLose')) +
        '</span>' +
        '</button>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-paper-win').addEventListener('click', function () {
        recordResult(true);
      });
      document.getElementById('btn-paper-lose').addEventListener('click', function () {
        recordResult(false);
      });
      return;
    }

    // 5. Paper summary
    if (p.screen === 'paper-summary') {
      const scoreText = p.variant === 'dingo' ? String(p.score) : p.score + ' / ' + p.maxRounds;
      const desc =
        p.variant === 'dingo'
          ? i18n.getDingoRating(p.score, lang)
          : i18n.getKoalaRating(p.score, lang).description;

      viewEl.innerHTML =
        '<main class="page page-2xl px-safe page-pad-lg stack-35 anim-screen" style="position:relative">' +
        (p.score >= 2 ? ui.victoryBurst() : '') +
        '<section class="panel panel-border-2 panel-pond" style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="font-display tabular-nums" style="font-size:2.25rem;font-weight:800;display:inline-flex;align-items:center;gap:0.5rem">' +
        '<span style="color:#F28C18;display:inline-flex">' +
        icon('trophy', 'ico-8') +
        '</span>' +
        '<span>' +
        esc(scoreText) +
        '</span>' +
        '</div>' +
        '<p class="text-muted" style="font-size:0.8125rem;line-height:1.4">' +
        esc(desc) +
        '</p>' +
        '</div>' +
        ui.platypusMascot(p.score >= 2 ? 'happy' : 'default', 'mascot-22 shrink-0') +
        '</section>' +
        '<section class="list-card">' +
        p.history
          .map(function (h) {
            return (
              '<div class="list-row">' +
              '<span class="font-semibold">' +
              h.roundNumber +
              '. ' +
              esc(h.secretWord) +
              '</span>' +
              '<span class="font-bold ' +
              (h.won ? 'text-emerald' : 'text-red') +
              '" style="font-size:0.75rem">' +
              (h.won ? '+1' : '0') +
              '</span>' +
              '</div>'
            );
          })
          .join('') +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-2xl">' +
        '<button type="button" id="btn-psum-home" class="btn btn-outline">' +
        esc(t('btnHome')) +
        '</button>' +
        '<button type="button" id="btn-psum-again" class="btn btn-flex btn-pond">' +
        icon('rotateCcw', 'ico-4') +
        '<span>' +
        esc(t('btnPlayAgain')) +
        '</span>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-psum-home').addEventListener('click', function () {
        sound.tap();
        persistPaper(null);
        persistRoute('home');
        render();
      });
      document.getElementById('btn-psum-again').addEventListener('click', function () {
        sound.cardFlip();
        openSetup('paper');
      });
    }
  }

  /* ==================== CUSTOM WORDS BULK PARSER ==================== */
  function parseCustomWordInput(rawText) {
    if (!rawText) return [];
    const trimmed = String(rawText).trim();
    if (!trimmed) return [];

    // Also accept JSON array if someone imports a JSON list
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(function (x) {
              return typeof x === 'string';
            })
            .map(function (x) {
              return x.trim().slice(0, 40);
            })
            .filter(Boolean);
        }
      } catch (_) {}
    }

    return trimmed
      .split(/[\n,;]+/)
      .map(function (w) {
        return w.trim().replace(/^[-•*\d.)\s]+/, '').trim().slice(0, 40);
      })
      .filter(Boolean);
  }

  function mergeCustomWords(candidates) {
    const existingLower = new Set(
      state.customNouns.map(function (w) {
        return w.toLowerCase();
      })
    );
    const added = [];
    for (let i = 0; i < candidates.length; i++) {
      const w = candidates[i];
      const key = w.toLowerCase();
      if (w && !existingLower.has(key)) {
        existingLower.add(key);
        added.push(w);
      }
    }
    if (added.length > 0) {
      state.customNouns = added.concat(state.customNouns);
      storage.saveCustomNouns(state.customNouns);
    }
    return added.length;
  }

  /* ==================== MODULES SCREEN ==================== */
  function renderModules() {
    const lang = getLang();
    const tabs = [
      { id: 'numbers', label: t('modTabNumbers'), ico: 'dices' },
      { id: 'board', label: t('modTabBoard'), ico: 'grid' },
      { id: 'adjectives', label: t('modTabCards'), ico: 'shuffle' },
      { id: 'custom', label: t('modTabCustom'), ico: 'penLine' },
    ];

    const tabsHtml =
      '<div class="seg-4">' +
      tabs
        .map(function (tItem) {
          return (
            '<button type="button" data-mod-tab="' +
            tItem.id +
            '" class="seg-tab ' +
            (state.activeModule === tItem.id ? 'active' : '') +
            '">' +
            icon(tItem.ico, 'ico-35') +
            '<span class="truncate">' +
            esc(tItem.label) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>';

    let contentHtml = '';
    if (state.activeModule === 'numbers') {
      contentHtml =
        '<section class="panel secret-center stack-4">' +
        '<button type="button" id="mod-num-card" class="secret-card soft-bg" style="max-width:260px;height:290px">' +
        '<span style="font-size:0.75rem;font-weight:600;opacity:0.8">' +
        esc(t('card1to8')) +
        '</span>' +
        '<div id="mod-num-mid">' +
        ui.platypusMascot('cape', 'mascot-28') +
        '</div>' +
        '<span id="mod-num-bot" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;font-weight:600;z-index:2">' +
        icon('eye', 'ico-4') +
        '<span>' +
        esc(t('modHoldCard')) +
        '</span>' +
        '</span>' +
        '<div id="mod-num-peek"></div>' +
        '</button>' +
        '<button type="button" id="btn-mod-reshuffle" class="btn btn-ink" style="min-height:48px;padding:0 1.5rem;font-size:0.875rem">' +
        icon('refreshCw', 'ico-4') +
        '<span>' +
        esc(t('modNewNumber')) +
        '</span>' +
        '</button>' +
        '</section>';
    } else if (state.activeModule === 'board') {
      contentHtml =
        '<section class="stack-3">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
        '<span class="text-muted" style="font-size:0.75rem">' +
        esc(t('modTapToSwap')) +
        '</span>' +
        '<button type="button" id="btn-mod-regen" class="btn btn-sm btn-ochre">' +
        icon('refreshCw', 'ico-4') +
        '<span>' +
        esc(t('modNew8')) +
        '</span>' +
        '</button>' +
        '</div>' +
        '<div class="board-grid">' +
        state.modBoardWords
          .map(function (word, idx) {
            return (
              '<button type="button" data-mod-swap="' +
              idx +
              '" class="noun-card">' +
              '<div class="noun-card-head">' +
              '<span class="noun-card-num tabular-nums">' +
              (idx + 1) +
              '</span>' +
              '<span style="color:rgba(217,115,6,0.65);display:inline-flex">' +
              icon('refreshCw', 'ico-35') +
              '</span>' +
              '</div>' +
              '<div class="noun-card-word">' +
              esc(word) +
              '</div>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        ui.pondStrip('pond-strip') +
        '</section>';
    } else if (state.activeModule === 'adjectives') {
      const dealtHtml =
        state.modDrawnAdjs.length > 0
          ? '<div class="adj-grid">' +
            state.modDrawnAdjs
              .map(function (adj, idx) {
                return (
                  '<div class="anim-card-pop" style="animation-delay:' +
                  idx * 25 +
                  'ms;border-radius:1rem;background:var(--pond-soft);border:2px solid rgba(0,153,216,0.45);padding:0.75rem 0.875rem;font-family:var(--font-display);font-weight:700;font-size:0.9375rem">' +
                  esc(adj) +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
          : '<div style="border-radius:1rem;border:1px dashed var(--slate-200);padding:1.5rem;display:flex;flex-direction:column;align-items:center;gap:0.5rem;font-size:0.75rem;color:var(--slate-400)">' +
            ui.platypusMascot('default', 'mascot-16') +
            '<span>' +
            esc(t('modSelectCount')) +
            '</span>' +
            '</div>';

      contentHtml =
        '<section class="panel stack-35" style="padding:1rem">' +
        '<div class="seg-4" style="background:transparent;padding:0;gap:0.5rem">' +
        [1, 4, 6, 8]
          .map(function (cnt) {
            return (
              '<button type="button" data-deal-cnt="' +
              cnt +
              '" class="btn btn-sm btn-pond tabular-nums" style="padding:0">+' +
              cnt +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        dealtHtml +
        '</section>';
    } else if (state.activeModule === 'custom') {
      const hasCustom = state.customNouns.length > 0;
      const toolbarHtml = state.confirmClearCustom
        ? '<div class="custom-toolbar" style="justify-content:space-between">' +
          '<span class="font-semibold text-red" style="font-size:0.75rem">' +
          esc(t('modClearConfirm', { count: state.customNouns.length })) +
          '</span>' +
          '<div style="display:flex;gap:0.375rem">' +
          '<button type="button" id="btn-custom-clear-cancel" class="btn-xs btn-outline">' +
          esc(t('discardCancel')) +
          '</button>' +
          '<button type="button" id="btn-custom-clear-go" class="btn-danger-sm" style="min-height:36px">' +
          esc(t('modClearAll')) +
          '</button>' +
          '</div>' +
          '</div>'
        : '<div class="custom-toolbar">' +
          '<button type="button" id="btn-custom-copy" class="btn-xs btn-outline"' +
          (!hasCustom ? ' disabled' : '') +
          '>' +
          icon('copy', 'ico-35') +
          '<span>' +
          esc(t('modExportCopy')) +
          '</span>' +
          '</button>' +
          '<button type="button" id="btn-custom-download" class="btn-xs btn-outline"' +
          (!hasCustom ? ' disabled' : '') +
          '>' +
          icon('download', 'ico-35') +
          '<span>' +
          esc(t('modExportDownload')) +
          '</span>' +
          '</button>' +
          '<button type="button" id="btn-custom-import" class="btn-xs btn-outline">' +
          icon('upload', 'ico-35') +
          '<span>' +
          esc(t('modImportFile')) +
          '</span>' +
          '</button>' +
          '<input type="file" id="input-custom-file" accept=".txt,.csv,.json,text/plain" style="display:none" />' +
          (hasCustom
            ? '<button type="button" id="btn-custom-clear-ask" class="btn-xs btn-outline" style="margin-left:auto;color:var(--red-600)">' +
              icon('trash', 'ico-35') +
              '<span>' +
              esc(t('modClearAll')) +
              '</span>' +
              '</button>'
            : '') +
          '</div>';

      const listHtml = !hasCustom
        ? '<div style="padding:1rem 0;display:flex;flex-direction:column;align-items:center;gap:0.5rem;font-size:0.75rem;color:var(--slate-400);text-align:center">' +
          ui.platypusMascot('happy', 'mascot-16') +
          '<span>' +
          esc(t('modCustomEmpty')) +
          '</span>' +
          '</div>'
        : '<div class="home-grid" style="gap:0.5rem">' +
          state.customNouns
            .map(function (word, idx) {
              return (
                '<div class="custom-word-chip">' +
                '<span class="font-semibold truncate" style="font-size:0.875rem">' +
                esc(word) +
                '</span>' +
                '<button type="button" data-del-noun="' +
                idx +
                '" class="trash-btn" aria-label="' +
                esc(t('ariaDeleteWord', { word: word })) +
                '">' +
                icon('trash', 'ico-35') +
                '</button>' +
                '</div>'
              );
            })
            .join('') +
          '</div>';

      contentHtml =
        '<section class="panel stack-3" style="padding:1rem">' +
        '<form id="form-custom-noun" class="stack-2">' +
        '<textarea id="input-custom-noun" class="text-area" rows="2" placeholder="' +
        esc(t('modCustomPlaceholder')) +
        '"></textarea>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
        '<span class="text-muted" style="font-size:0.6875rem;line-height:1.3">' +
        esc(t('modBulkHint')) +
        '</span>' +
        '<button type="submit" id="btn-add-noun" class="btn btn-sm btn-ochre shrink-0" disabled>' +
        icon('plus', 'ico-4') +
        '<span>' +
        esc(t('modAddBtn')) +
        '</span>' +
        '</button>' +
        '</div>' +
        '</form>' +
        (state.customFeedback
          ? '<div class="custom-feedback">' + esc(state.customFeedback) + '</div>'
          : '') +
        toolbarHtml +
        listHtml +
        '</section>';
    }

    viewEl.innerHTML =
      '<main class="page page-4xl px-safe page-pad-sm stack-35 anim-screen">' +
      tabsHtml +
      contentHtml +
      '</main>';

    viewEl.querySelectorAll('[data-mod-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sound.tap();
        state.activeModule = btn.getAttribute('data-mod-tab');
        state.customFeedback = '';
        state.confirmClearCustom = false;
        renderModules();
      });
    });

    if (state.activeModule === 'numbers') {
      const card = document.getElementById('mod-num-card');
      const mid = document.getElementById('mod-num-mid');
      const bot = document.getElementById('mod-num-bot');
      const peek = document.getElementById('mod-num-peek');

      bindHoldPeek(card, function (isHolding) {
        if (isHolding) {
          mid.innerHTML =
            '<span class="secret-huge-num tabular-nums">' + state.modSecretNum + '</span>';
          bot.innerHTML = icon('eyeOff', 'ico-4') + '<span>' + esc(t('releaseToHide')) + '</span>';
          peek.innerHTML = ui.peekingPlatypus('peeking-abs');
        } else {
          mid.innerHTML = ui.platypusMascot('cape', 'mascot-28');
          bot.innerHTML = icon('eye', 'ico-4') + '<span>' + esc(t('modHoldCard')) + '</span>';
          peek.innerHTML = '';
        }
      });

      document.getElementById('btn-mod-reshuffle').addEventListener('click', function () {
        sound.cardFlip();
        state.modSecretNum = engine.drawRandomSlotNumber();
        renderModules();
      });
    }

    if (state.activeModule === 'board') {
      document.getElementById('btn-mod-regen').addEventListener('click', function () {
        sound.cardFlip();
        const shuffled = engine.shuffleArray(engine.getAllNouns(state.customNouns, lang));
        state.modBoardWords = shuffled.slice(0, 8);
        state.modNounPool = shuffled.slice(8);
        renderModules();
      });

      viewEl.querySelectorAll('[data-mod-swap]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.cardFlip();
          const idx = Number(btn.getAttribute('data-mod-swap'));
          let pool = state.modNounPool.slice();
          if (pool.length === 0) {
            const current = new Set(state.modBoardWords);
            pool = engine.shuffleArray(
              engine.getAllNouns(state.customNouns, lang).filter(function (w) {
                return !current.has(w);
              })
            );
          }
          const next = pool.shift();
          if (!next) return;
          state.modBoardWords[idx] = next;
          state.modNounPool = pool;
          renderModules();
        });
      });
    }

    if (state.activeModule === 'adjectives') {
      viewEl.querySelectorAll('[data-deal-cnt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.cardFlip();
          const cnt = Number(btn.getAttribute('data-deal-cnt'));
          let deck = state.modAdjDeck.slice();
          if (deck.length < cnt) {
            deck = deck.concat(engine.shuffleArray(i18n.getAdjectives(lang)));
          }
          state.modDrawnAdjs = deck.slice(0, cnt);
          state.modAdjDeck = deck.slice(cnt);
          renderModules();
        });
      });
    }

    if (state.activeModule === 'custom') {
      const form = document.getElementById('form-custom-noun');
      const input = document.getElementById('input-custom-noun');
      const addBtn = document.getElementById('btn-add-noun');

      input.addEventListener('input', function () {
        addBtn.disabled = !input.value.trim();
      });

      input.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && input.value.trim()) {
          e.preventDefault();
          form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const words = parseCustomWordInput(input.value);
        if (words.length === 0) return;
        const addedCount = mergeCustomWords(words);
        sound.tap();
        state.confirmClearCustom = false;
        state.customFeedback =
          addedCount > 0
            ? t('modAddedFeedback', { count: addedCount })
            : t('modDuplicateFeedback');
        renderModules();
      });

      const copyBtn = document.getElementById('btn-custom-copy');
      if (copyBtn) {
        copyBtn.addEventListener('click', async function () {
          if (state.customNouns.length === 0) return;
          sound.tap();
          const payload = state.customNouns.join('\n');
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(payload);
              state.customFeedback = t('modCopiedFeedback', { count: state.customNouns.length });
            } else {
              throw new Error('no-clipboard');
            }
          } catch (_) {
            // Fallback copy via temporary offscreen textarea
            try {
              const ta = document.createElement('textarea');
              ta.value = payload;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              const ok = document.execCommand('copy');
              document.body.removeChild(ta);
              state.customFeedback = ok
                ? t('modCopiedFeedback', { count: state.customNouns.length })
                : t('modCopyFailed');
            } catch (_e) {
              state.customFeedback = t('modCopyFailed');
            }
          }
          renderModules();
        });
      }

      const downloadBtn = document.getElementById('btn-custom-download');
      if (downloadBtn) {
        downloadBtn.addEventListener('click', function () {
          if (state.customNouns.length === 0) return;
          sound.tap();
          const blob = new Blob([state.customNouns.join('\n') + '\n'], {
            type: 'text/plain;charset=utf-8',
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'platypus-custom-words.txt';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () {
            URL.revokeObjectURL(url);
          }, 1000);
        });
      }

      const importBtn = document.getElementById('btn-custom-import');
      const fileInput = document.getElementById('input-custom-file');
      if (importBtn && fileInput) {
        importBtn.addEventListener('click', function () {
          sound.tap();
          fileInput.click();
        });
        fileInput.addEventListener('change', function () {
          const file = fileInput.files && fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = function () {
            const words = parseCustomWordInput(String(reader.result || ''));
            const addedCount = mergeCustomWords(words);
            sound.tap();
            state.confirmClearCustom = false;
            state.customFeedback =
              addedCount > 0
                ? t('modImportedFeedback', { count: addedCount })
                : t('modImportNone');
            renderModules();
          };
          reader.readAsText(file);
        });
      }

      const clearAskBtn = document.getElementById('btn-custom-clear-ask');
      if (clearAskBtn) {
        clearAskBtn.addEventListener('click', function () {
          sound.tap();
          state.confirmClearCustom = true;
          renderModules();
        });
      }
      const clearCancelBtn = document.getElementById('btn-custom-clear-cancel');
      if (clearCancelBtn) {
        clearCancelBtn.addEventListener('click', function () {
          sound.tap();
          state.confirmClearCustom = false;
          renderModules();
        });
      }
      const clearGoBtn = document.getElementById('btn-custom-clear-go');
      if (clearGoBtn) {
        clearGoBtn.addEventListener('click', function () {
          sound.tap();
          state.customNouns = [];
          storage.saveCustomNouns([]);
          state.confirmClearCustom = false;
          state.customFeedback = '';
          renderModules();
        });
      }

      viewEl.querySelectorAll('[data-del-noun]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          const idx = Number(btn.getAttribute('data-del-noun'));
          state.customNouns.splice(idx, 1);
          storage.saveCustomNouns(state.customNouns);
          state.customFeedback = '';
          renderModules();
        });
      });
    }
  }

  /* ==================== MODALS (SETTINGS & RULES) ==================== */
  function renderModals() {
    if (!state.settingsOpen && !state.rulesOpen) {
      modalRootEl.innerHTML = '';
      return;
    }

    const lang = getLang();

    if (state.settingsOpen) {
      const s = state.settings;

      // Offline cache status block
      let offlineStatusHtml = '';
      if (!state.offlineCache) {
        offlineStatusHtml =
          '<div class="offline-status-row">' +
          icon('refreshCw', 'ico-4 anim-spin') +
          '<span>' +
          esc(t('offlineStatusChecking')) +
          '</span>' +
          '</div>';
      } else if (!state.offlineCache.supported) {
        offlineStatusHtml =
          '<div class="offline-status-row warn">' +
          icon('shieldAlert', 'ico-4') +
          '<span>' +
          esc(t('offlineStatusUnavailable')) +
          '</span>' +
          '</div>';
      } else if (state.offlineCache.ready) {
        offlineStatusHtml =
          '<div class="offline-status-row ready">' +
          icon('checkCircle', 'ico-4') +
          '<span>' +
          esc(
            t('offlineStatusReady', {
              cached: state.offlineCache.cached,
              total: state.offlineCache.total,
            })
          ) +
          '</span>' +
          '</div>';
      } else {
        offlineStatusHtml =
          '<div class="offline-status-row warn">' +
          icon('refreshCw', 'ico-4') +
          '<span>' +
          esc(
            t('offlineStatusPartial', {
              cached: state.offlineCache.cached,
              total: state.offlineCache.total,
            })
          ) +
          '</span>' +
          '</div>';
      }

      let pwaBlockHtml = '';
      if (pwa.isInstalled) {
        pwaBlockHtml =
          '<div class="text-emerald font-semibold" style="display:flex;align-items:center;gap:0.5rem;font-size:0.75rem">' +
          icon('check', 'ico-4') +
          '<span>' +
          esc(t('pwaInstalled')) +
          '</span>' +
          '</div>';
      } else if (pwa.deferredPrompt) {
        pwaBlockHtml =
          '<button type="button" id="btn-pwa-install" class="btn btn-full btn-sm btn-ochre">' +
          icon('download', 'ico-4') +
          '<span>' +
          esc(t('pwaInstallBtn')) +
          '</span>' +
          '</button>';
      } else if (pwa.isIOS) {
        pwaBlockHtml =
          '<div class="stack-2">' +
          '<button type="button" id="btn-ios-hint" class="btn btn-full btn-sm" style="background:var(--ochre-soft);color:var(--ochre-dark)">' +
          icon('share', 'ico-4') +
          '<span>' +
          esc(t('pwaIosBtn')) +
          '</span>' +
          '</button>' +
          (state.showIOSHint
            ? '<ol style="font-size:0.75rem;color:var(--slate-600);padding-left:1.25rem;margin:0.25rem 0 0">' +
              '<li>' +
              esc(t('pwaIosStep1')) +
              '</li>' +
              '<li>' +
              esc(t('pwaIosStep2')) +
              '</li>' +
              '</ol>'
            : '') +
          '</div>';
      } else {
        pwaBlockHtml =
          '<p class="text-muted" style="font-size:0.75rem">' +
          esc(t('pwaFallbackHint')) +
          '</p>';
      }

      const reinstallHtml = !state.confirmReinstall
        ? '<button type="button" id="btn-reinstall-ask" class="btn btn-full btn-sm btn-outline">' +
          icon('refreshCw', 'ico-4') +
          '<span>' +
          esc(t('reinstallBtn')) +
          '</span>' +
          '</button>'
        : '<div style="display:flex;align-items:center;gap:0.5rem">' +
          '<button type="button" id="btn-reinstall-cancel" class="btn btn-sm btn-outline"' +
          (state.reinstalling ? ' disabled' : '') +
          '>' +
          esc(t('reinstallCancel')) +
          '</button>' +
          '<button type="button" id="btn-reinstall-go" class="btn btn-sm btn-flex btn-ink"' +
          (state.reinstalling ? ' disabled' : '') +
          '>' +
          icon('refreshCw', 'ico-4 ' + (state.reinstalling ? 'anim-spin' : '')) +
          '<span>' +
          esc(state.reinstalling ? t('reinstallUpdating') : t('reinstallConfirm')) +
          '</span>' +
          '</button>' +
          '</div>';

      const themeOpts = [
        { id: 'auto', label: t('themeAuto'), ico: 'monitor' },
        { id: 'light', label: t('themeLight'), ico: 'sun' },
        { id: 'dark', label: t('themeDark'), ico: 'moon' },
      ];

      modalRootEl.innerHTML =
        '<div id="modal-backdrop" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="' +
        esc(t('settingsTitle')) +
        '">' +
        '<div id="modal-sheet" class="modal-sheet">' +
        '<div class="modal-header">' +
        '<h2 class="font-display" style="font-size:1.125rem;font-weight:700">' +
        esc(t('settingsTitle')) +
        '</h2>' +
        '<button type="button" id="btn-modal-close" class="icon-btn icon-btn-right" aria-label="' +
        esc(t('ariaClose')) +
        '">' +
        icon('x', 'ico-5') +
        '</button>' +
        '</div>' +
        '<div class="modal-body stack-4">' +
        '<button type="button" id="btn-open-rules" style="width:100%;min-height:56px;padding:0 1rem;border-radius:1rem;background:var(--pond-soft);color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<span class="font-semibold" style="display:flex;align-items:center;gap:0.75rem;font-size:0.875rem">' +
        '<span class="text-pond-dark" style="display:inline-flex">' +
        icon('bookOpen', 'ico-5') +
        '</span>' +
        '<span>' +
        esc(t('btnRules')) +
        '</span>' +
        '</span>' +
        '<span class="text-pond-dark" style="display:inline-flex">' +
        icon('chevronRight', 'ico-4') +
        '</span>' +
        '</button>' +
        '<div class="panel stack-25" style="padding:0.875rem 1rem;border-radius:1rem">' +
        '<div class="font-semibold" style="font-size:0.8125rem;color:var(--slate-600)">' +
        esc(t('settingThemeTitle')) +
        '</div>' +
        '<div class="theme-seg">' +
        themeOpts
          .map(function (opt) {
            return (
              '<button type="button" data-theme-opt="' +
              opt.id +
              '" class="theme-seg-btn ' +
              (s.theme === opt.id ? 'active' : '') +
              '">' +
              icon(opt.ico, 'ico-35') +
              '<span>' +
              esc(opt.label) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="list-card">' +
        '<div class="list-row">' +
        '<div style="display:flex;align-items:center;gap:0.75rem">' +
        icon('volume2', 'ico-5') +
        '<span class="font-semibold">' +
        esc(t('settingSound')) +
        '</span>' +
        '</div>' +
        '<button type="button" role="switch" aria-checked="' +
        s.soundEnabled +
        '" id="sw-sound" class="switch ' +
        (s.soundEnabled ? 'checked' : '') +
        '"><span class="switch-thumb"></span></button>' +
        '</div>' +
        '<div class="list-row">' +
        '<div style="display:flex;align-items:center;gap:0.75rem">' +
        icon('vibrate', 'ico-5') +
        '<span class="font-semibold">' +
        esc(t('settingHaptics')) +
        '</span>' +
        '</div>' +
        '<button type="button" role="switch" aria-checked="' +
        s.hapticsEnabled +
        '" id="sw-haptics" class="switch ' +
        (s.hapticsEnabled ? 'checked' : '') +
        '"><span class="switch-thumb"></span></button>' +
        '</div>' +
        '<div class="list-row">' +
        '<div style="display:flex;align-items:center;gap:0.75rem;min-width:0">' +
        icon('sun', 'ico-5') +
        '<div class="min-w-0">' +
        '<div class="font-semibold">' +
        esc(t('settingKeepAwake')) +
        '</div>' +
        (!wakeLock.supported
          ? '<div style="font-size:0.6875rem;color:var(--slate-400)">' +
            esc(t('settingWakeLockUnsupported')) +
            '</div>'
          : '') +
        '</div>' +
        '</div>' +
        '<button type="button" role="switch" aria-checked="' +
        s.keepAwake +
        '" id="sw-awake" class="switch ' +
        (s.keepAwake ? 'checked' : '') +
        '"><span class="switch-thumb"></span></button>' +
        '</div>' +
        '</div>' +
        '<div class="panel stack-3" style="padding:1rem;border-radius:1rem">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap">' +
        '<div style="display:flex;align-items:center;gap:0.625rem">' +
        '<span style="color:#F28C18;display:inline-flex">' +
        icon('smartphone', 'ico-5') +
        '</span>' +
        '<div class="font-semibold" style="font-size:0.875rem">' +
        esc(t('settingOfflineApp')) +
        '</div>' +
        '</div>' +
        (!state.isOnline
          ? '<span class="network-pill">' +
            icon('wifiOff', 'ico-35') +
            '<span>' +
            esc(t('networkOfflineBadge')) +
            '</span></span>'
          : '') +
        '</div>' +
        offlineStatusHtml +
        pwaBlockHtml +
        '</div>' +
        '<div class="panel stack-25" style="padding:1rem;border-radius:1rem">' +
        '<div style="font-size:0.75rem;color:var(--slate-600)">' +
        esc(t('reinstallDesc')) +
        '</div>' +
        (state.reinstallError
          ? '<div class="text-red font-semibold" style="font-size:0.75rem">' +
            esc(state.reinstallError) +
            '</div>'
          : '') +
        reinstallHtml +
        '</div>' +
        '</div>' +
        '<div class="modal-footer pb-safe">' +
        '<button type="button" id="btn-modal-done" class="btn btn-full btn-ink" style="min-height:48px;font-size:0.875rem">' +
        esc(t('btnDone')) +
        '</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      function closeSettings() {
        state.settingsOpen = false;
        renderModals();
      }

      document.getElementById('modal-backdrop').addEventListener('click', closeSettings);
      document.getElementById('modal-sheet').addEventListener('click', function (e) {
        e.stopPropagation();
      });
      document.getElementById('btn-modal-close').addEventListener('click', closeSettings);
      document.getElementById('btn-modal-done').addEventListener('click', closeSettings);

      document.getElementById('btn-open-rules').addEventListener('click', function () {
        sound.tap();
        state.settingsOpen = false;
        state.rulesOpen = true;
        renderModals();
      });

      function updateSettings(patch) {
        state.settings = Object.assign({}, state.settings, patch);
        storage.saveSettings(state.settings);
        sound.setSoundEnabled(state.settings.soundEnabled);
        sound.setHapticsEnabled(state.settings.hapticsEnabled);
        wakeLock.setEnabled(state.settings.keepAwake);
        applyTheme(state.settings.theme);
        sound.tap();
        renderModals();
      }

      modalRootEl.querySelectorAll('[data-theme-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextTheme = btn.getAttribute('data-theme-opt');
          updateSettings({ theme: nextTheme });
        });
      });

      document.getElementById('sw-sound').addEventListener('click', function () {
        updateSettings({ soundEnabled: !state.settings.soundEnabled });
      });
      document.getElementById('sw-haptics').addEventListener('click', function () {
        updateSettings({ hapticsEnabled: !state.settings.hapticsEnabled });
      });
      document.getElementById('sw-awake').addEventListener('click', function () {
        updateSettings({ keepAwake: !state.settings.keepAwake });
      });

      const installBtn = document.getElementById('btn-pwa-install');
      if (installBtn) {
        installBtn.addEventListener('click', function () {
          pwa.install();
        });
      }
      const iosBtn = document.getElementById('btn-ios-hint');
      if (iosBtn) {
        iosBtn.addEventListener('click', function () {
          state.showIOSHint = !state.showIOSHint;
          renderModals();
        });
      }
      const askBtn = document.getElementById('btn-reinstall-ask');
      if (askBtn) {
        askBtn.addEventListener('click', function () {
          state.confirmReinstall = true;
          state.reinstallError = '';
          renderModals();
        });
      }
      const cancelBtn = document.getElementById('btn-reinstall-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
          state.confirmReinstall = false;
          state.reinstallError = '';
          renderModals();
        });
      }
      const goBtn = document.getElementById('btn-reinstall-go');
      if (goBtn) {
        goBtn.addEventListener('click', async function () {
          state.reinstalling = true;
          state.reinstallError = '';
          renderModals();
          const ok = await storage.reinstallAppPreservingState();
          if (!ok) {
            state.reinstalling = false;
            state.confirmReinstall = false;
            state.reinstallError = t('reinstallOfflineErr');
            renderModals();
          }
        });
      }
      return;
    }

    // Unified single-page scrollable Rules modal
    if (state.rulesOpen) {
      const ratingsRows = i18n
        .getKoalaRatings(lang)
        .map(function (row) {
          return (
            '<div class="ratings-row">' +
            '<span class="font-mono font-bold text-ochre-dark tabular-nums shrink-0" style="width:1rem">' +
            row.score +
            '</span>' +
            '<span>' +
            esc(row.description) +
            '</span>' +
            '</div>'
          );
        })
        .join('');

      modalRootEl.innerHTML =
        '<div id="modal-backdrop" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="' +
        esc(t('rulesTitle')) +
        '">' +
        '<div id="modal-sheet" class="modal-sheet modal-wide">' +
        '<div class="modal-header">' +
        '<h2 class="font-display" style="font-size:1.125rem;font-weight:700">' +
        esc(t('rulesTitle')) +
        '</h2>' +
        '<button type="button" id="btn-rules-close" class="icon-btn icon-btn-right" aria-label="' +
        esc(t('ariaClose')) +
        '">' +
        icon('x', 'ico-5') +
        '</button>' +
        '</div>' +
        '<div class="modal-body">' +
        i18n.getRulesHtml(lang, ui.platypusFamily('family-rules'), ratingsRows) +
        '</div>' +
        '<div class="modal-footer pb-safe">' +
        '<button type="button" id="btn-rules-done" class="btn btn-full btn-ink" style="min-height:48px;font-size:0.875rem">' +
        esc(t('btnClose')) +
        '</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      function closeRules() {
        state.rulesOpen = false;
        renderModals();
      }
      document.getElementById('modal-backdrop').addEventListener('click', closeRules);
      document.getElementById('modal-sheet').addEventListener('click', function (e) {
        e.stopPropagation();
      });
      document.getElementById('btn-rules-close').addEventListener('click', closeRules);
      document.getElementById('btn-rules-done').addEventListener('click', closeRules);
    }
  }

  function render() {
    renderTopBar();
    if (state.route === 'home') renderHome();
    else if (state.route === 'setup-digital') renderSetup();
    else if (state.route === 'digital-game') renderDigital();
    else if (state.route === 'paper-mode') renderPaper();
    else if (state.route === 'modules') renderModules();
    renderModals();
  }

  document.addEventListener('DOMContentLoaded', function () {
    topbarEl = document.getElementById('topbar');
    viewEl = document.getElementById('view');
    modalRootEl = document.getElementById('modal-root');
    render();
    refreshOfflineCacheStatus();
  });
})();
