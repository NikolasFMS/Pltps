(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});
  const data = App.data;
  const storage = App.storage;
  const sound = App.sound;
  const wakeLock = App.wakeLock;
  const pwa = App.pwa;
  const ui = App.ui;
  const engine = App.engine;

  const esc = ui.esc;
  const icon = ui.icon;

  // Build remembered player roster & count
  function initRoster() {
    const saved = storage.loadSavedPlayers();
    const out = [];
    for (let i = 0; i < 14; i++) {
      const remembered = saved && saved.roster ? saved.roster[i] : '';
      if (typeof remembered === 'string' && remembered.length > 0) {
        out.push(remembered);
      } else {
        out.push(data.DEFAULT_PLAYER_NAMES[i] || 'Игрок ' + (i + 1));
      }
    }
    return out;
  }

  function initPlayerCount() {
    const saved = storage.loadSavedPlayers();
    if (saved && saved.count) {
      return Math.max(3, Math.min(8, saved.count));
    }
    return 4;
  }

  // Global application state
  const state = {
    settings: storage.loadSettings(),
    customNouns: storage.loadCustomNouns(),
    digitalGame: storage.loadDigitalGame(),
    paperState: storage.loadPaperMode(),
    dingoRecord: storage.loadDingoRecord(),
    route: 'home',
    setupTarget: 'digital',

    // Modals
    settingsOpen: false,
    rulesOpen: false,
    showIOSHint: false,
    confirmReinstall: false,
    reinstalling: false,

    // Setup transient state (with remembered players)
    setupStep: 1,
    setupVariant: 'koala',
    setupSydneyWithDingo: false,
    setupHandSize: 8,
    setupPlayerCount: initPlayerCount(),
    setupRoster: initRoster(),

    // Digital flow transient state
    selectedCardIdx: null,
    selectedSlotsToEliminate: [],
    sydneySelection: [0, 1, 2],
    accusedGuideIdx: null,

    // Paper flow transient state
    paperRevealHand: false,
    paperDrawnExtraWord: null,
    paperChangedSlotHint: null,

    // Modules transient state
    activeModule: 'numbers',
    modSecretNum: engine.drawRandomSlotNumber(),
    modBoardWords: [],
    modNounPool: [],
    modAdjDeck: engine.shuffleArray(data.DEFAULT_ADJECTIVES),
    modDrawnAdjs: [],
  };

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

    const shuffled = engine.shuffleArray(engine.getAllNouns(state.customNouns));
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

  pwa.onChange = function () {
    if (state.settingsOpen) renderModals();
  };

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

  function recordDingo(score) {
    state.dingoRecord = storage.updateDingoRecord(score);
  }

  function openSetup(target) {
    state.setupTarget = target;
    state.setupStep = 1;
    if (target === 'paper' && (state.setupVariant === 'chameleon' || state.setupVariant === 'sydney')) {
      state.setupVariant = 'koala';
      if (state.setupPlayerCount > 8) state.setupPlayerCount = 8;
    }
    persistRoute('setup-digital');
    render();
  }

  // DOM roots
  let topbarEl;
  let viewEl;
  let modalRootEl;

  function getHeader() {
    if (state.route === 'home') return { title: 'Кто же тут?' };
    if (state.route === 'setup-digital') {
      return {
        title: state.setupTarget === 'digital' ? 'Новая партия' : 'Бумага и карандаш',
      };
    }
    if (state.route === 'digital-game' && state.digitalGame) {
      const g = state.digitalGame;
      const tag =
        g.variant === 'chameleon'
          ? 'Хамелеон · '
          : g.variant === 'dingo'
          ? 'Динго · '
          : g.variant === 'sydney'
          ? 'Сидней · '
          : '';
      return {
        title: 'Раунд ' + g.roundNumber + (g.maxRounds ? '/' + g.maxRounds : ''),
        meta: tag + 'Очки: ' + g.score,
      };
    }
    if (state.route === 'paper-mode' && state.paperState) {
      const p = state.paperState;
      return {
        title: 'Раунд ' + p.roundNumber + (p.maxRounds ? '/' + p.maxRounds : ''),
        meta: 'Очки: ' + p.score,
      };
    }
    return { title: 'Модули' };
  }

  function renderTopBar() {
    const h = getHeader();
    const showBack = state.route === 'setup-digital' || state.route === 'modules';
    const showHome = state.route === 'digital-game' || state.route === 'paper-mode';

    topbarEl.innerHTML =
      '<div class="topbar-inner px-safe">' +
      '<div class="topbar-left">' +
      (showBack
        ? '<button type="button" id="btn-top-back" aria-label="Назад" class="icon-btn icon-btn-left">' +
          icon('arrowLeft', 'ico-5') +
          '</button>'
        : '') +
      (showHome && !showBack
        ? '<button type="button" id="btn-top-home" aria-label="Главная" class="icon-btn icon-btn-left">' +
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
      '<button type="button" id="btn-top-settings" aria-label="Настройки" class="icon-btn icon-btn-right">' +
      icon('settings', 'ico-5') +
      '</button>' +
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
    const settingsBtn = document.getElementById('btn-top-settings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', function () {
        sound.tap();
        state.settingsOpen = true;
        state.confirmReinstall = false;
        renderModals();
      });
    }
  }

  // Reusable Hold-to-Confirm binding
  function bindHoldConfirm(btnEl, opts) {
    if (!btnEl) return;
    const durationMs = opts.durationMs || 550;
    const fillEl = btnEl.querySelector('.hold-btn-fill');
    const textEl = btnEl.querySelector('.hold-btn-label');
    const defaultLabel = opts.label;
    const holdingLabel = opts.holdingLabel || 'Держите...';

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

  // Reusable Hold-to-Peek secret card binding (toggles inner view without destroying pointer capture)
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
  function renderHome() {
    const hasSavedDigital = Boolean(state.digitalGame && state.digitalGame.screen !== 'game-over');
    const hasSavedPaper = Boolean(state.paperState && state.paperState.screen !== 'paper-summary');

    let resumeHtml = '';
    if (hasSavedDigital || hasSavedPaper) {
      const label = hasSavedDigital
        ? 'Раунд ' + state.digitalGame.roundNumber + ' · Очки: ' + state.digitalGame.score
        : 'Бумага · Раунд ' + state.paperState.roundNumber + ' · Очки: ' + state.paperState.score;
      resumeHtml =
        '<section class="resume-banner">' +
        '<div class="min-w-0">' +
        '<div class="resume-title truncate">' +
        esc(label) +
        '</div>' +
        '<div class="resume-sub">Активная партия</div>' +
        '</div>' +
        '<button type="button" id="btn-home-resume" class="btn-resume">' +
        icon('rotateCcw', 'ico-4') +
        '<span>Продолжить</span>' +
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
              'Рекорд Динго: ' +
              state.dingoRecord +
              '</span>'
            : '') +
          (state.customNouns.length > 0
            ? '<span class="metric-item metric-ochre tabular-nums">Своих слов: ' +
              state.customNouns.length +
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
      '<h2 class="hero-title">Цифровая игра</h2>' +
      '<p class="hero-sub">Коала · Динго · Хамелеон · Сидней</p>' +
      '</div>' +
      '</div>' +
      '<div class="hero-cta">' +
      icon('play', 'ico-4') +
      '<span>Играть</span>' +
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
      '<h2 class="home-subcard-title">Бумага и карандаш</h2>' +
      '<p class="home-subcard-desc">Лист стола, 1–8 и карты</p>' +
      '</div>' +
      '</div>' +
      '<div class="home-subcard-cta bg-pond"><span>Открыть</span>' +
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
      '<h2 class="home-subcard-title">Модули</h2>' +
      '<p class="home-subcard-desc">Колоды и свои слова</p>' +
      '</div>' +
      '</div>' +
      '<div class="home-subcard-cta bg-ink"><span>Выбрать</span>' +
      icon('arrowRight', 'ico-4') +
      '</div>' +
      '</button>' +
      '</div>' +
      '<div class="home-footer-art">' +
      ui.platypusFamily('family-home') +
      ui.pondStrip('pond-strip') +
      metricsHtml +
      '</div>' +
      '</main>';

    const resumeBtn = document.getElementById('btn-home-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', function () {
        sound.tap();
        persistRoute(hasSavedDigital ? 'digital-game' : 'paper-mode');
        render();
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
      persistRoute('modules');
      render();
    });
  }

  /* ==================== SETUP SCREEN ==================== */
  function renderSetup() {
    const allowExtended = state.setupTarget === 'digital';
    const v = state.setupVariant;
    const minPlayers = v === 'sydney' ? 6 : v === 'chameleon' ? 4 : 3;
    const maxPlayers = v === 'sydney' ? 14 : v === 'chameleon' ? 10 : 8;

    if (state.setupStep === 1) {
      const variants = [
        {
          id: 'koala',
          title: 'Режим Коалы',
          meta: 'Классика · 4 раунда · 3–8 игроков',
          mascot: 'default',
          activeCls: 'active-ochre',
        },
      ];
      if (allowExtended) {
        variants.push({
          id: 'chameleon',
          title: 'Режим Хамелеона',
          meta: 'Предатель среди Ведущих · 4–10 игроков',
          mascot: 'chameleon',
          activeCls: 'active-emerald',
        });
      }
      variants.push({
        id: 'dingo',
        title: 'Режим Динго',
        meta: 'На рекорд до первого провала · 3–8 игроков',
        mascot: 'cape',
        activeCls: 'active-ochre',
      });
      if (allowExtended) {
        variants.push({
          id: 'sydney',
          title: 'Режим Сиднея',
          meta: 'Большая компания · 3 Ведущих · 9+ игроков',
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
            '<span>Вместе с режимом Динго (на рекорд)</span>' +
            '<input type="checkbox" id="chk-sydney-dingo"' +
            (state.setupSydneyWithDingo ? ' checked' : '') +
            ' />' +
            '</label>'
          : '';

      const handOpts = [
        { size: 8, label: '8 карт', sub: 'Обычный' },
        { size: 6, label: '6 карт', sub: 'Сложнее' },
        { size: 4, label: '4 карты', sub: 'Хардкор' },
      ];

      viewEl.innerHTML =
        '<main class="page page-3xl px-safe page-pad-lg">' +
        '<div class="stack-4 anim-slide-left">' +
        '<div class="step-header">' +
        '<h1 class="page-h1">Режим и карты</h1>' +
        '<span class="step-counter tabular-nums">1 / 2</span>' +
        '</div>' +
        '<div class="grid-1-sm-2">' +
        cardsHtml +
        '</div>' +
        sydneyDingoHtml +
        '<div class="stack-2">' +
        '<div class="label-xs">Карт прилагательных на старте</div>' +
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
              opt.label +
              '</span>' +
              '<span class="seg-btn-sub">' +
              opt.sub +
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
        '<span>Далее: игроки</span>' +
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
          renderSetup();
        });
      });

      const chk = document.getElementById('chk-sydney-dingo');
      if (chk) {
        chk.addEventListener('change', function () {
          state.setupSydneyWithDingo = chk.checked;
        });
      }

      viewEl.querySelectorAll('[data-hand]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          state.setupHandSize = Number(btn.getAttribute('data-hand'));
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
      roleSummary = '3 Ведущих · остальные Искатели';
    } else if (v === 'chameleon') {
      roleSummary =
        count === 4
          ? '1 Искатель · 3 Ведущих (1 Хамелеон)'
          : '2 Искателя · ' + (count - 2) + ' Ведущих (1 Хамелеон)';
    } else {
      roleSummary = count === 3 ? '1 Искатель · 2 Ведущих' : '2 Искателя · ' + (count - 2) + ' Ведущих';
    }

    const singleSeeker = count === 3 || (v === 'chameleon' && count === 4);
    let playersHtml = '';
    for (let i = 0; i < count; i++) {
      let roleHint = 'Ведущий';
      let isSeeker = false;
      if (v === 'sydney') {
        roleHint = 'Участник';
      } else if (singleSeeker) {
        isSeeker = i === 0;
        roleHint = isSeeker ? 'Искатель (жетон)' : 'Ведущий';
      } else {
        isSeeker = i <= 1;
        roleHint = i === 0 ? '1-й Искатель' : i === 1 ? '2-й Искатель' : 'Ведущий';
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
        '" placeholder="Игрок ' +
        (i + 1) +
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
      '<h1 class="page-h1">Игроки по кругу</h1>' +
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
      '<button type="button" id="btn-p-dec" class="counter-btn" aria-label="Уменьшить"' +
      (count <= minPlayers ? ' disabled' : '') +
      '>' +
      icon('minus', 'ico-4') +
      '</button>' +
      '<span class="counter-val tabular-nums">' +
      count +
      '</span>' +
      '<button type="button" id="btn-p-inc" class="counter-btn" aria-label="Увеличить"' +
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
      '<button type="button" id="btn-setup-back" class="btn btn-outline">Назад</button>' +
      '<button type="button" id="btn-setup-launch" class="btn btn-flex btn-ochre">' +
      '<span>Раздать карты</span>' +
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
      const cleaned = [];
      for (let i = 0; i < state.setupPlayerCount; i++) {
        const val = (state.setupRoster[i] || '').trim() || 'Игрок ' + (i + 1);
        cleaned.push(val);
        state.setupRoster[i] = val;
      }
      persistPlayers();

      if (state.setupTarget === 'digital') {
        const created = engine.createDigitalGame({
          variant: state.setupVariant,
          sydneyWithDingo: state.setupSydneyWithDingo,
          handSize: state.setupHandSize,
          playerNames: cleaned,
          customNouns: state.customNouns,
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
        });
        state.paperRevealHand = false;
        state.paperDrawnExtraWord = null;
        state.paperChangedSlotHint = null;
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
        '<h1 class="font-display" style="font-size:1.25rem;font-weight:700">Выберите 3 Ведущих</h1>' +
        '<span class="text-pond-dark font-semibold tabular-nums" style="font-size:0.75rem">По ' +
        g.sydneyCurrentHandSize +
        ' карт каждому</span>' +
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
              (chosen
                ? '<span class="text-ochre-dark shrink-0" style="display:inline-flex">' +
                  icon('check', 'ico-4') +
                  '</span>'
                : '') +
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
        '<span>Выбрано ' +
        sel.length +
        ' / 3</span>' +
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
          renderDigital();
        });
      });

      document.getElementById('btn-sydney-confirm').addEventListener('click', function () {
        if (state.sydneySelection.length !== 3) return;
        sound.cardFlip();
        persistDigital(engine.assignSydneyGuides(g, state.sydneySelection));
        render();
      });
      return;
    }

    // 1. Board review
    if (g.screen === 'board-review') {
      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-3 anim-screen">' +
        '<div class="roles-strip">' +
        '<div class="min-w-0 truncate"><span class="text-ochre-dark font-bold">Искатели: </span><span class="font-semibold">' +
        esc(seekerNames.join(', ')) +
        '</span></div>' +
        '<div class="min-w-0 truncate"><span class="text-pond-dark font-bold">Ведущие: </span><span class="font-semibold">' +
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
        (isChameleonMode
          ? 'Среди Ведущих 1 тайный Хамелеон — слово узнаете на своём ходу'
          : 'Нажмите на незнакомое слово для замены') +
        '</span>' +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-board-next" class="btn btn-full ' +
        (isChameleonMode ? 'btn-emerald' : 'btn-ochre') +
        '">' +
        '<span>' +
        (isChameleonMode ? 'К первому Ведущему' : 'Вытянуть тайное число') +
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
        '<h1 class="page-h1">Только для Ведущих</h1>' +
        '<p class="text-muted" style="font-size:0.75rem;margin-top:0.25rem">Не смотрят: ' +
        esc(seekerNames.join(', ')) +
        '</p>' +
        '</div>' +
        '<button type="button" id="secret-hold-card" class="secret-card">' +
        '<span id="secret-top-lbl" style="font-size:0.75rem;font-weight:600;opacity:0.85">Карта 1–8</span>' +
        '<div id="secret-mid" style="display:flex;flex-direction:column;align-items:center;gap:0.5rem">' +
        ui.platypusMascot('cape', 'mascot-28') +
        '<span class="text-ochre-dark font-semibold" style="font-size:0.75rem">Удерживайте, чтобы увидеть</span>' +
        '</div>' +
        '<span id="secret-bot-lbl" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;font-weight:600;z-index:2">' +
        icon('eye', 'ico-4') +
        '<span>Зажмите карту</span>' +
        '</span>' +
        '<div id="secret-peek-wrap"></div>' +
        '</button>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-to-guide" class="btn btn-full btn-ink">' +
        '<span>К Ведущему</span>' +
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
          topLbl.textContent = 'Загаданное слово';
          midEl.innerHTML =
            '<div class="secret-big-num tabular-nums">' +
            g.secretSlot +
            '</div>' +
            '<div class="secret-word">' +
            esc(secretSlotObj.word) +
            '</div>';
          botLbl.innerHTML = icon('eyeOff', 'ico-4') + '<span>Отпустите, чтобы скрыть</span>';
          peekWrap.innerHTML = ui.peekingPlatypus('peeking-abs');
        } else {
          topLbl.textContent = 'Карта 1–8';
          midEl.innerHTML =
            ui.platypusMascot('cape', 'mascot-28') +
            '<span class="text-ochre-dark font-semibold" style="font-size:0.75rem">Удерживайте, чтобы увидеть</span>';
          botLbl.innerHTML = icon('eye', 'ico-4') + '<span>Зажмите карту</span>';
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

    // 3. Guide gate (with hold-to-open protection & always-visible mini board)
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

      viewEl.innerHTML =
        '<main class="page page-xl px-safe page-pad-lg stack-4 anim-screen">' +
        '<div class="panel panel-border-2 panel-pond" style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
        '<div class="min-w-0 stack-2">' +
        '<div class="text-pond-dark font-bold" style="font-size:0.75rem">' +
        (isChameleonMode ? 'Личный ход · Роль скрыта' : 'Ход Ведущего') +
        '</div>' +
        '<h1 class="page-h1-xl truncate">' +
        esc(currentGuide.name) +
        '</h1>' +
        '<p class="text-muted" style="font-size:0.75rem">Передайте телефон игроку ' +
        esc(currentGuide.name) +
        '</p>' +
        '</div>' +
        ui.platypusMascot(isChameleonMode ? 'chameleon' : 'default', 'mascot-24 shrink-0') +
        '</div>' +
        (g.lastGuidePassed
          ? '<div class="notice-ochre">Прошлый Ведущий спасовал — нужно сыграть карту.</div>'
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
        '<span class="hold-btn-label">Удерживайте: я ' +
        esc(currentGuide.name) +
        '</span>' +
        '</span>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      bindHoldConfirm(document.getElementById('btn-hold-guide'), {
        label: 'Удерживайте: я ' + currentGuide.name,
        holdingLabel: 'Открываем карты...',
        onComplete: function () {
          state.selectedCardIdx = null;
          persistDigital(Object.assign({}, g, { screen: 'guide-turn' }));
          render();
          window.scrollTo(0, 0);
        },
      });
      return;
    }

    // 4. Guide turn (board always visible + Chameleon secret banner)
    if (g.screen === 'guide-turn') {
      const targetHtml = isCurrentGuideChameleon
        ? '<section class="chameleon-banner">' +
          '<div class="min-w-0">' +
          '<div style="font-size:0.6875rem;font-weight:700;color:#D1FAE5;display:flex;align-items:center;gap:0.25rem">' +
          icon('shieldAlert', 'ico-35') +
          '<span>ТЫ ХАМЕЛЕОН · Слово скрыто!</span>' +
          '</div>' +
          '<div class="font-display font-bold" style="font-size:0.9375rem;line-height:1.25;margin-top:0.125rem">' +
          'Подстройся под подсказки или запутай Искателей' +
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
            'Подсказки: <span class="font-semibold text-pond-dark">' +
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
        '<span>Пас</span>' +
        '</button>' +
        '<button type="button" id="btn-guide-play" class="btn btn-flex btn-pond"' +
        (state.selectedCardIdx === null ? ' disabled' : '') +
        '>' +
        '<span>Выложить подсказку</span>' +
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
          // Update selected classes without full animation replay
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
        const next = engine.playGuideClue(g, state.selectedCardIdx);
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
        '<div style="font-size:0.75rem;font-weight:700;opacity:0.85">Подсказка · ' +
        esc(g.lastClue.guideName) +
        '</div>' +
        '<div class="clue-hero-title">Утконос — ' +
        esc(g.lastClue.word.toLowerCase()) +
        '!</div>' +
        '<div style="font-size:0.75rem;opacity:0.88;padding-top:0.25rem">Ход Искателей: ' +
        esc(seekerNames.join(', ')) +
        '</div>' +
        '</div>' +
        ui.platypusMascot('happy', 'mascot-24 shrink-0') +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-to-seekers" class="btn btn-full btn-ochre">' +
        '<span>Исключить лишнее</span>' +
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
            (isSel
              ? '<span class="text-red" style="display:inline-flex">' + icon('xCircle', 'ico-4') + '</span>'
              : '') +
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
        '<span>' +
        (selCount === 0
          ? 'Выберите 1–2 слова'
          : 'Кукабарра! Убрать (' + selCount + ')') +
        '</span>' +
        (selCount > 0 ? icon('arrowRight', 'ico-5') : '') +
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
          renderDigital();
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
              : 'Спасовал / не ходил') +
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
        (g.pendingWordFound
          ? 'Слово найдено (+1): ' + esc(secretSlotObj.word)
          : 'Слово потеряно (0): ' + esc(secretSlotObj.word)) +
        '</div>' +
        '<h1 class="font-display" style="font-size:1.375rem;font-weight:800">Кто был Хамелеоном?</h1>' +
        '<p class="text-muted" style="font-size:0.75rem">Обсудите подсказки и выберите подозреваемого (+1 очко за разоблачение)</p>' +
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
        '<span>Раскрыть Хамелеона</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      viewEl.querySelectorAll('[data-accuse-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          state.accusedGuideIdx = Number(btn.getAttribute('data-accuse-idx'));
          renderDigital();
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

    // 7. Round result
    if (g.screen === 'round-result') {
      const latestSummary = g.history[g.history.length - 1];
      const won = g.lastRoundWon === true;
      const points = latestSummary ? latestSummary.pointsEarned : won ? 1 : 0;
      const isFinal =
        (isDingoStyle && !won) ||
        (!isDingoStyle && g.maxRounds !== null && g.roundNumber >= g.maxRounds);

      const titleText = isChameleonMode
        ? latestSummary && latestSummary.chameleonCaught
          ? 'Хамелеон пойман!'
          : 'Хамелеон сбежал!'
        : won
        ? 'Утконос найден!'
        : 'Это был утконос';

      const mascotVar = isChameleonMode
        ? latestSummary && latestSummary.chameleonCaught
          ? 'happy'
          : 'chameleon'
        : won
        ? 'happy'
        : 'oops';

      const chameleonInfoHtml =
        isChameleonMode && latestSummary && latestSummary.chameleonName
          ? '<section class="panel" style="background:var(--emerald-50);border-color:rgba(16,185,129,0.4);padding:0.75rem 1rem;display:flex;align-items:center;justify-content:space-between;gap:0.5rem;font-size:0.875rem">' +
            '<span>Хамелеоном был: <strong>' +
            esc(latestSummary.chameleonName) +
            '</strong></span>' +
            '<span class="font-bold ' +
            (latestSummary.chameleonCaught ? 'text-emerald' : 'text-red') +
            '" style="font-size:0.75rem">' +
            (latestSummary.chameleonCaught ? 'Разоблачён (+1)' : 'Ушёл (0)') +
            '</span>' +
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
            (fromChameleon ? ' (Хамелеон)' : '') +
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
        '" style="font-size:0.75rem">+' +
        points +
        ' ' +
        (points === 1 ? 'очко' : points === 2 ? 'очка' : 'очков') +
        '</div>' +
        '<h1 class="page-h1">' +
        esc(titleText) +
        '</h1>' +
        '<div class="font-display font-bold text-ochre-dark" style="font-size:1.125rem">#' +
        g.secretSlot +
        ' ' +
        esc(secretSlotObj.word) +
        '</div>' +
        '</div>' +
        ui.platypusMascot(mascotVar, 'mascot-22 shrink-0') +
        '</section>' +
        chameleonInfoHtml +
        '<section class="list-card">' +
        cluesListHtml +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-next-round" class="btn btn-full btn-ochre">' +
        '<span>' +
        (isFinal ? 'Итоги партии' : 'Раунд ' + (g.roundNumber + 1)) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      document.getElementById('btn-next-round').addEventListener('click', function () {
        sound.cardFlip();
        const next = engine.advanceToNextRound(g);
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
        ? data.getDingoRating(g.score)
        : isChameleonMode
        ? data.getChameleonRating(g.score)
        : data.getKoalaRating(g.score).description;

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
              ? '<div class="font-semibold text-emerald" style="font-size:0.6875rem;margin-top:0.25rem">Хамелеон: ' +
                esc(item.chameleonName) +
                (item.chameleonCaught ? ' · пойман' : ' · сбежал') +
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
        '<button type="button" id="btn-over-home" class="btn btn-outline">Главная</button>' +
        '<button type="button" id="btn-over-again" class="btn btn-flex btn-ochre">' +
        icon('rotateCcw', 'ico-4') +
        '<span>Ещё раз</span>' +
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

    const roles = engine.computeRolesForStandard(p.playerNames.length, p.seekerTokenIndex);
    const seekerNames = roles.seekerIndices.map(function (i) {
      return p.playerNames[i];
    });
    const guideNames = roles.guideIndices.map(function (i) {
      return p.playerNames[i];
    });

    // 1. Paper board
    if (p.screen === 'paper-board') {
      const boardHtml = p.board
        .map(function (word, idx) {
          const slotNum = idx + 1;
          const isUpd = state.paperChangedSlotHint === slotNum;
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

      viewEl.innerHTML =
        '<main class="page page-4xl px-safe page-pad stack-3 anim-screen">' +
        '<div class="roles-strip">' +
        '<div class="min-w-0 truncate"><span class="text-ochre-dark font-bold">Искатели: </span><span class="font-semibold">' +
        esc(seekerNames.join(', ')) +
        '</span></div>' +
        '<div class="min-w-0 truncate"><span class="text-pond-dark font-bold">1-й Вед.: </span><span class="font-semibold">' +
        esc(guideNames[0]) +
        '</span></div>' +
        '</div>' +
        '<div class="board-grid">' +
        boardHtml +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:0.25rem;text-align:center">' +
        ui.pondStrip('pond-strip') +
        '<span style="font-size:0.6875rem;color:var(--slate-400)">' +
        (p.roundNumber === 1
          ? 'Перепишите 8 слов на лист · нажмите для замены'
          : 'Обновите слово #' + (state.paperChangedSlotHint || '') + ' на листе') +
        '</span>' +
        '</div>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-4xl">' +
        '<button type="button" id="btn-paper-next" class="btn btn-full btn-pond">' +
        '<span>' +
        (p.roundNumber === 1 ? 'Раздать прилагательные' : 'К числу 1–8') +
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

      const bodyHtml = !state.paperRevealHand
        ? '<div class="panel panel-border-2 panel-pond stack-4">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:1rem">' +
          '<div class="stack-2">' +
          '<div class="font-display font-bold" style="font-size:1.125rem">Личные ' +
          p.handSize +
          ' слов</div>' +
          '<p class="text-muted" style="font-size:0.75rem">Передайте телефон игроку ' +
          esc(activeHand.playerName) +
          '</p>' +
          '</div>' +
          ui.platypusMascot('detective', 'mascot-20 shrink-0') +
          '</div>' +
          '<button type="button" id="btn-paper-hold-hand" class="hold-btn">' +
          '<span class="hold-btn-fill"></span>' +
          '<span class="hold-btn-content">' +
          icon('fingerprint', 'ico-5') +
          '<span class="hold-btn-label">Удерживайте: я ' +
          esc(activeHand.playerName) +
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
          '<span>Скрыть список</span>' +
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
        (isLastPlayer
          ? 'К тайному числу'
          : 'Далее: ' + esc(p.hands[p.activeHandIndex + 1].playerName)) +
        '</span>' +
        icon('arrowRight', 'ico-5') +
        '</button>' +
        '</div>' +
        '</div>' +
        '</main>';

      if (!state.paperRevealHand) {
        bindHoldConfirm(document.getElementById('btn-paper-hold-hand'), {
          label: 'Удерживайте: я ' + activeHand.playerName,
          holdingLabel: 'Открываем список...',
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
        'Искатели не смотрят: <strong style="color:var(--slate-700)">' +
        esc(seekerNames.join(', ')) +
        '</strong></div>' +
        '<button type="button" id="paper-secret-card" class="secret-card-wide">' +
        '<div id="paper-secret-left" style="text-align:left;z-index:2;min-width:0">' +
        '<div class="font-display font-bold" style="font-size:1.25rem">Тайное число 1–8</div>' +
        '<div class="text-ochre-dark font-semibold" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;margin-top:0.25rem">' +
        icon('eye', 'ico-4') +
        '<span>Удерживайте для показа Ведущим</span>' +
        '</div>' +
        '</div>' +
        '<div id="paper-secret-right" class="shrink-0">' +
        ui.platypusMascot('cape', 'mascot-20') +
        '</div>' +
        '</button>' +
        '<section class="panel stack-3" style="padding:1rem">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<span class="font-display font-bold" style="font-size:1rem">Добор прилагательного</span>' +
        '<button type="button" id="btn-paper-draw" class="btn btn-sm btn-pond">' +
        icon('plus', 'ico-4') +
        '<span>+1 карта</span>' +
        '</button>' +
        '</div>' +
        (state.paperDrawnExtraWord
          ? '<div class="anim-card-pop" style="border-radius:1rem;background:var(--pond-soft);border:1px solid rgba(0,153,216,0.35);padding:0.75rem 1rem;display:flex;align-items:center;justify-content:space-between">' +
            '<span class="font-display font-bold text-pond-dark" style="font-size:1.125rem">' +
            esc(state.paperDrawnExtraWord) +
            '</span>' +
            '<button type="button" id="btn-paper-hide-extra" class="text-muted font-semibold" style="font-size:0.75rem;padding:0.25rem 0.5rem">Скрыть</button>' +
            '</div>'
          : '') +
        '</section>' +
        '<div class="bottom-bar px-safe pb-safe">' +
        '<div class="bottom-bar-inner page-xl">' +
        '<button type="button" id="btn-paper-end" class="btn btn-full btn-ink">' +
        '<span>Итог раунда</span>' +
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
            '<div class="font-display font-bold" style="font-size:1.25rem">Тайное число 1–8</div>' +
            '<div class="text-ochre-dark font-semibold" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;margin-top:0.25rem">' +
            icon('eye', 'ico-4') +
            '<span>Удерживайте для показа Ведущим</span>' +
            '</div>';
          rightEl.innerHTML = ui.platypusMascot('cape', 'mascot-20');
        }
      });

      document.getElementById('btn-paper-draw').addEventListener('click', function () {
        sound.cardFlip();
        let deck = p.adjectiveDeck.slice();
        if (deck.length === 0) deck = engine.shuffleArray(data.DEFAULT_ADJECTIVES);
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
          const fresh = engine.shuffleArray(
            data.DEFAULT_NOUNS.filter(function (w) {
              return !onBoard.has(w);
            })
          );
          replacement = fresh.shift() || 'Утконос';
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

        state.paperChangedSlotHint = slotNum;
        persistPaper(
          Object.assign({}, p, {
            roundNumber: p.roundNumber + 1,
            score: nextScore,
            board: nextBoard,
            reserve: reserve,
            nounBox: nounBox,
            seekerTokenIndex: nextToken,
            secretSlot: engine.drawRandomSlotNumber(),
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
        '<div class="text-muted font-semibold" style="font-size:0.75rem">Итог раунда</div>' +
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
        '<span>Угадали (+1)</span>' +
        '</button>' +
        '<button type="button" id="btn-paper-lose" class="outcome-btn outcome-lose">' +
        icon('xCircle', 'ico-7') +
        '<span>Проиграли (0)</span>' +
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
          ? data.getDingoRating(p.score)
          : data.getKoalaRating(p.score).description;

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
        '<button type="button" id="btn-psum-home" class="btn btn-outline">Главная</button>' +
        '<button type="button" id="btn-psum-again" class="btn btn-flex btn-pond">' +
        icon('rotateCcw', 'ico-4') +
        '<span>Ещё раз</span>' +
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

  /* ==================== MODULES SCREEN ==================== */
  function renderModules() {
    const tabs = [
      { id: 'numbers', label: '1–8', ico: 'dices' },
      { id: 'board', label: 'Поле', ico: 'grid' },
      { id: 'adjectives', label: 'Карты', ico: 'shuffle' },
      { id: 'custom', label: 'Свои', ico: 'penLine' },
    ];

    const tabsHtml =
      '<div class="seg-4">' +
      tabs
        .map(function (t) {
          return (
            '<button type="button" data-mod-tab="' +
            t.id +
            '" class="seg-tab ' +
            (state.activeModule === t.id ? 'active' : '') +
            '">' +
            icon(t.ico, 'ico-35') +
            '<span class="truncate">' +
            t.label +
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
        '<span style="font-size:0.75rem;font-weight:600;opacity:0.8">Карта 1–8</span>' +
        '<div id="mod-num-mid">' +
        ui.platypusMascot('cape', 'mascot-28') +
        '</div>' +
        '<span id="mod-num-bot" style="display:inline-flex;align-items:center;gap:0.375rem;font-size:0.75rem;font-weight:600;z-index:2">' +
        icon('eye', 'ico-4') +
        '<span>Удерживайте карту</span>' +
        '</span>' +
        '<div id="mod-num-peek"></div>' +
        '</button>' +
        '<button type="button" id="btn-mod-reshuffle" class="btn btn-ink" style="min-height:48px;padding:0 1.5rem;font-size:0.875rem">' +
        icon('refreshCw', 'ico-4') +
        '<span>Новое число</span>' +
        '</button>' +
        '</section>';
    } else if (state.activeModule === 'board') {
      contentHtml =
        '<section class="stack-3">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
        '<span class="text-muted" style="font-size:0.75rem">Нажмите на слово для замены</span>' +
        '<button type="button" id="btn-mod-regen" class="btn btn-sm btn-ochre">' +
        icon('refreshCw', 'ico-4') +
        '<span>Новые 8</span>' +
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
            '<span>Выберите количество карт</span>' +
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
      const listHtml =
        state.customNouns.length === 0
          ? '<div style="padding:1.25rem 0;display:flex;flex-direction:column;align-items:center;gap:0.5rem;font-size:0.75rem;color:var(--slate-400);text-align:center">' +
            ui.platypusMascot('happy', 'mascot-16') +
            '<span>Свои слова автоматически замешиваются в колоду</span>' +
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
                  '" class="trash-btn" aria-label="Удалить ' +
                  esc(word) +
                  '">' +
                  icon('trash', 'ico-35') +
                  '</button>' +
                  '</div>'
                );
              })
              .join('') +
            '</div>';

      contentHtml =
        '<section class="panel stack-35" style="padding:1rem">' +
        '<form id="form-custom-noun" class="input-row">' +
        '<input type="text" id="input-custom-noun" class="text-input" placeholder="Новое слово..." maxlength="40" />' +
        '<button type="submit" id="btn-add-noun" class="btn btn-sm btn-ochre" disabled>' +
        icon('plus', 'ico-4') +
        '<span>Добавить</span>' +
        '</button>' +
        '</form>' +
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
          bot.innerHTML = icon('eyeOff', 'ico-4') + '<span>Отпустите, чтобы скрыть</span>';
          peek.innerHTML = ui.peekingPlatypus('peeking-abs');
        } else {
          mid.innerHTML = ui.platypusMascot('cape', 'mascot-28');
          bot.innerHTML = icon('eye', 'ico-4') + '<span>Удерживайте карту</span>';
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
        const shuffled = engine.shuffleArray(engine.getAllNouns(state.customNouns));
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
              engine.getAllNouns(state.customNouns).filter(function (w) {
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
            deck = deck.concat(engine.shuffleArray(data.DEFAULT_ADJECTIVES));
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

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const cleaned = input.value.trim();
        if (!cleaned) return;
        const exists = state.customNouns.some(function (w) {
          return w.toLowerCase() === cleaned.toLowerCase();
        });
        if (exists) {
          input.value = '';
          addBtn.disabled = true;
          return;
        }
        sound.tap();
        state.customNouns = [cleaned].concat(state.customNouns);
        storage.saveCustomNouns(state.customNouns);
        renderModules();
      });

      viewEl.querySelectorAll('[data-del-noun]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sound.tap();
          const idx = Number(btn.getAttribute('data-del-noun'));
          state.customNouns.splice(idx, 1);
          storage.saveCustomNouns(state.customNouns);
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

    if (state.settingsOpen) {
      const s = state.settings;
      let pwaBlockHtml = '';
      if (pwa.isInstalled) {
        pwaBlockHtml =
          '<div class="text-emerald font-semibold" style="display:flex;align-items:center;gap:0.5rem;font-size:0.75rem">' +
          icon('check', 'ico-4') +
          '<span>Установлено на устройство и работает без интернета</span>' +
          '</div>';
      } else if (pwa.deferredPrompt) {
        pwaBlockHtml =
          '<button type="button" id="btn-pwa-install" class="btn btn-full btn-sm btn-ochre">' +
          icon('download', 'ico-4') +
          '<span>Установить на устройство</span>' +
          '</button>';
      } else if (pwa.isIOS) {
        pwaBlockHtml =
          '<div class="stack-2">' +
          '<button type="button" id="btn-ios-hint" class="btn btn-full btn-sm" style="background:var(--ochre-soft);color:var(--ochre-dark)">' +
          icon('share', 'ico-4') +
          '<span>Как установить на iPhone / iPad</span>' +
          '</button>' +
          (state.showIOSHint
            ? '<ol style="font-size:0.75rem;color:var(--slate-600);padding-left:1.25rem;margin:0.25rem 0 0">' +
              '<li>Откройте сайт в Safari и нажмите кнопку «Поделиться».</li>' +
              '<li>Выберите «На экран «Домой»» и нажмите «Добавить».</li>' +
              '</ol>'
            : '') +
          '</div>';
      } else {
        pwaBlockHtml =
          '<p class="text-muted" style="font-size:0.75rem">Работает локально и без интернета. Для установки откройте меню браузера и выберите «Установить приложение» или «На экран «Домой»».</p>';
      }

      const reinstallHtml = !state.confirmReinstall
        ? '<button type="button" id="btn-reinstall-ask" class="btn btn-full btn-sm btn-outline">' +
          icon('refreshCw', 'ico-4') +
          '<span>Переустановить приложение</span>' +
          '</button>'
        : '<div style="display:flex;align-items:center;gap:0.5rem">' +
          '<button type="button" id="btn-reinstall-cancel" class="btn btn-sm btn-outline"' +
          (state.reinstalling ? ' disabled' : '') +
          '>Отмена</button>' +
          '<button type="button" id="btn-reinstall-go" class="btn btn-sm btn-flex btn-ink"' +
          (state.reinstalling ? ' disabled' : '') +
          '>' +
          icon('refreshCw', 'ico-4 ' + (state.reinstalling ? 'anim-spin' : '')) +
          '<span>' +
          (state.reinstalling ? 'Обновляем...' : 'Подтвердить') +
          '</span>' +
          '</button>' +
          '</div>';

      modalRootEl.innerHTML =
        '<div id="modal-backdrop" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Настройки">' +
        '<div id="modal-sheet" class="modal-sheet">' +
        '<div class="modal-header">' +
        '<h2 class="font-display" style="font-size:1.125rem;font-weight:700">Настройки</h2>' +
        '<button type="button" id="btn-modal-close" class="icon-btn icon-btn-right" aria-label="Закрыть">' +
        icon('x', 'ico-5') +
        '</button>' +
        '</div>' +
        '<div class="modal-body stack-5">' +
        '<button type="button" id="btn-open-rules" style="width:100%;min-height:56px;padding:0 1rem;border-radius:1rem;background:var(--pond-soft);color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:0.75rem">' +
        '<span class="font-semibold" style="display:flex;align-items:center;gap:0.75rem;font-size:0.875rem">' +
        '<span class="text-pond-dark" style="display:inline-flex">' +
        icon('bookOpen', 'ico-5') +
        '</span>' +
        '<span>Правила игры</span>' +
        '</span>' +
        '<span class="text-pond-dark" style="display:inline-flex">' +
        icon('chevronRight', 'ico-4') +
        '</span>' +
        '</button>' +
        '<div class="list-card">' +
        '<div class="list-row">' +
        '<div style="display:flex;align-items:center;gap:0.75rem">' +
        icon('volume2', 'ico-5') +
        '<span class="font-semibold">Звук</span>' +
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
        '<span class="font-semibold">Тактильная отдача</span>' +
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
        '<div class="font-semibold">Не выключать экран</div>' +
        (!wakeLock.supported
          ? '<div style="font-size:0.6875rem;color:var(--slate-400)">Не поддерживается этим браузером</div>'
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
        '<div style="display:flex;align-items:center;gap:0.625rem">' +
        '<span style="color:#F28C18;display:inline-flex">' +
        icon('smartphone', 'ico-5') +
        '</span>' +
        '<div class="font-semibold" style="font-size:0.875rem">Автономное приложение</div>' +
        '</div>' +
        pwaBlockHtml +
        '</div>' +
        '<div class="panel stack-25" style="padding:1rem;border-radius:1rem">' +
        '<div style="font-size:0.75rem;color:var(--slate-600)">Обновит файлы и кэш только этой игры. Текущая партия, игроки, свои слова и другие приложения не пострадают.</div>' +
        reinstallHtml +
        '</div>' +
        '</div>' +
        '<div class="modal-footer pb-safe">' +
        '<button type="button" id="btn-modal-done" class="btn btn-full btn-ink" style="min-height:48px;font-size:0.875rem">Готово</button>' +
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
        sound.tap();
        renderModals();
      }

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
          renderModals();
        });
      }
      const cancelBtn = document.getElementById('btn-reinstall-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
          state.confirmReinstall = false;
          renderModals();
        });
      }
      const goBtn = document.getElementById('btn-reinstall-go');
      if (goBtn) {
        goBtn.addEventListener('click', function () {
          state.reinstalling = true;
          renderModals();
          storage.reinstallAppPreservingState();
        });
      }
      return;
    }

    // Unified single-page scrollable Rules modal
    if (state.rulesOpen) {
      const ratingsRows = data.KOALA_RATINGS.map(function (row) {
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
      }).join('');

      modalRootEl.innerHTML =
        '<div id="modal-backdrop" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Правила игры">' +
        '<div id="modal-sheet" class="modal-sheet modal-wide">' +
        '<div class="modal-header">' +
        '<h2 class="font-display" style="font-size:1.125rem;font-weight:700">Правила «Кто же тут?»</h2>' +
        '<button type="button" id="btn-rules-close" class="icon-btn icon-btn-right" aria-label="Закрыть">' +
        icon('x', 'ico-5') +
        '</button>' +
        '</div>' +
        '<div class="modal-body">' +
        '<section class="rules-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem">' +
        '<h3 style="margin:0">1. Цель и роли</h3>' +
        ui.platypusFamily('family-rules') +
        '</div>' +
        '<p>На поле лежат <strong>8 существительных</strong>. Ведущие знают тайный номер (1–8) и описывают это слово прилагательными. Искатели исключают лишние слова. Осталось только загаданное слово — команда получает <strong>1 очко</strong>.</p>' +
        '<ul>' +
        '<li><strong>3 игрока:</strong> 1 Искатель и 2 Ведущих.</li>' +
        '<li><strong>4–8 игроков:</strong> 2 Искателя и остальные — Ведущие.</li>' +
        '<li>На старте по <strong>8 карт</strong> прилагательных (сложнее — 6 или 4).</li>' +
        '</ul>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>2. Ход раунда</h3>' +
        '<ol>' +
        '<li><strong>Тайное число:</strong> Ведущие удерживают карту 1–8. Искатели не смотрят.</li>' +
        '<li><strong>Фаза А (Ведущий):</strong> играет 1 прилагательное со словами «Утконос...» или пасует. <strong>Два паса подряд запрещены.</strong> Если осталось 3 карты — добирает 1 до 4.</li>' +
        '<li><strong>Фаза Б (Искатели):</strong> исключают 1–2 лишних слова и говорят «Кукабарра!». Ведущие хранят тишину.</li>' +
        '<li><strong>Проверка:</strong> убрали загаданное — раунд проигран. Осталось одно оно — победа (+1). Иначе ходит следующий Ведущий.</li>' +
        '</ol>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>3. Новый раунд и оценки (Коала)</h3>' +
        '<p>Загаданное слово заменяется новой картой из запаса, остальные 7 снова открываются. Жетон Искателя переходит первому Ведущему прошлого раунда. Партия длится <strong>4 раунда</strong>.</p>' +
        '<div class="ratings-table">' +
        ratingsRows +
        '</div>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>4. Режим Хамелеона (предатель, от 4 игроков)</h3>' +
        '<p>Один из Ведущих тайно становится <strong>Хамелеоном</strong> — он <strong>не знает</strong> загаданное слово! Остальные Ведущие видят цель на своём ходу. Хамелеон пытается подстроиться под подсказки и не выдать себя (или сбить Искателей).</p>' +
        '<ul>' +
        '<li>В конце каждого раунда команда голосует, <strong>кто был Хамелеоном</strong>.</li>' +
        '<li><strong>+1 очко</strong> за найденное слово и <strong>+1 очко</strong> за разоблачение Хамелеона (до 2 очков за раунд, максимум 8 за 4 раунда).</li>' +
        '</ul>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>5. Режим Динго (на рекорд)</h3>' +
        '<p>Бесконечный запас слов — игра идёт до первого поражения. Жетон Искателя сдвигается на <strong>1 место</strong> при чётном числе игроков или на <strong>2 места</strong> при нечётном.</p>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>6. Режим Сиднея (9+ игроков)</h3>' +
        '<p>На каждый раунд выбираются <strong>3 Ведущих</strong>, остальные — Искатели. Карты прилагательных получают только Ведущие. В каждом новом раунде выбираются 3 других Ведущих и берут на 1 карту меньше (минимум 3). Сочетается с Динго.</p>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>7. Полезно знать</h3>' +
        '<ul>' +
        '<li>Незнакомое слово на поле можно заменить нажатием до начала раунда.</li>' +
        '<li>Свои слова добавляются в разделе «Модули → Свои».</li>' +
        '<li>Для защиты от подглядывания личные экраны открываются удержанием.</li>' +
        '</ul>' +
        '</section>' +
        '</div>' +
        '<div class="modal-footer pb-safe">' +
        '<button type="button" id="btn-rules-done" class="btn btn-full btn-ink" style="min-height:48px;font-size:0.875rem">Закрыть</button>' +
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
  });
})();
