(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});

  const STORAGE_PREFIX = 'kto_zhe_tut_platypus_vanilka_v1_';
  const CACHE_PREFIX = 'kto-zhe-tut-platypus-vanilka';

  const EXPECTED_ASSETS = [
    './index.html',
    './styles.css',
    './manifest.webmanifest',
    './icon.svg',
    './apple-touch-icon.png',
    './pwa-192x192.png',
    './pwa-512x512.png',
    './pwa-maskable-512x512.png',
    './js/data.js',
    './js/i18n.js',
    './js/storage.js',
    './js/sound.js',
    './js/icons.js',
    './js/engine.js',
    './js/app.js',
  ];

  const KEYS = {
    customNouns: STORAGE_PREFIX + 'custom_nouns',
    digitalGame: STORAGE_PREFIX + 'digital_game',
    paperMode: STORAGE_PREFIX + 'paper_mode',
    dingoRecord: STORAGE_PREFIX + 'dingo_record',
    activeRoute: STORAGE_PREFIX + 'active_route',
    settings: STORAGE_PREFIX + 'settings',
    savedPlayers: STORAGE_PREFIX + 'saved_players',
    setupPrefs: STORAGE_PREFIX + 'setup_prefs',
  };

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    hapticsEnabled: true,
    keepAwake: true,
    theme: 'auto',
    language: 'ru',
  };

  const DEFAULT_SETUP_PREFS = {
    variant: 'koala',
    sydneyWithDingo: false,
    handSize: 8,
  };

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      if (value === null || value === undefined) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
    } catch (_) {
      // ignore private mode / quota errors
    }
  }

  function loadSettings() {
    try {
      const raw = safeGet(KEYS.settings);
      if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
      const parsed = JSON.parse(raw);
      const theme =
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'auto'
          ? parsed.theme
          : DEFAULT_SETTINGS.theme;
      const language = parsed.language === 'en' ? 'en' : 'ru';
      return {
        soundEnabled:
          typeof parsed.soundEnabled === 'boolean'
            ? parsed.soundEnabled
            : DEFAULT_SETTINGS.soundEnabled,
        hapticsEnabled:
          typeof parsed.hapticsEnabled === 'boolean'
            ? parsed.hapticsEnabled
            : DEFAULT_SETTINGS.hapticsEnabled,
        keepAwake:
          typeof parsed.keepAwake === 'boolean'
            ? parsed.keepAwake
            : DEFAULT_SETTINGS.keepAwake,
        theme,
        language,
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    safeSet(KEYS.settings, JSON.stringify(settings));
  }

  function loadSetupPrefs() {
    try {
      const raw = safeGet(KEYS.setupPrefs);
      if (!raw) return Object.assign({}, DEFAULT_SETUP_PREFS);
      const parsed = JSON.parse(raw);
      const validVariants = ['koala', 'chameleon', 'dingo', 'sydney'];
      const validHands = [4, 6, 8];
      return {
        variant:
          validVariants.indexOf(parsed.variant) !== -1
            ? parsed.variant
            : DEFAULT_SETUP_PREFS.variant,
        sydneyWithDingo: Boolean(parsed.sydneyWithDingo),
        handSize:
          validHands.indexOf(parsed.handSize) !== -1
            ? parsed.handSize
            : DEFAULT_SETUP_PREFS.handSize,
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_SETUP_PREFS);
    }
  }

  function saveSetupPrefs(prefs) {
    safeSet(KEYS.setupPrefs, JSON.stringify(prefs));
  }

  function loadCustomNouns() {
    try {
      const raw = safeGet(KEYS.customNouns);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((w) => typeof w === 'string' && w.trim())
        : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomNouns(nouns) {
    safeSet(KEYS.customNouns, JSON.stringify(nouns));
  }

  function loadDigitalGame() {
    try {
      const raw = safeGet(KEYS.digitalGame);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveDigitalGame(state) {
    safeSet(KEYS.digitalGame, state ? JSON.stringify(state) : null);
  }

  function loadPaperMode() {
    try {
      const raw = safeGet(KEYS.paperMode);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function savePaperMode(state) {
    safeSet(KEYS.paperMode, state ? JSON.stringify(state) : null);
  }

  function loadDingoRecord() {
    try {
      const num = Number(safeGet(KEYS.dingoRecord));
      return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
    } catch (_) {
      return 0;
    }
  }

  function updateDingoRecord(score) {
    const current = loadDingoRecord();
    if (score > current) {
      safeSet(KEYS.dingoRecord, String(score));
      return score;
    }
    return current;
  }

  function loadSavedRoute() {
    const raw = safeGet(KEYS.activeRoute);
    if (
      raw === 'home' ||
      raw === 'setup-digital' ||
      raw === 'digital-game' ||
      raw === 'paper-mode' ||
      raw === 'modules'
    ) {
      return raw;
    }
    return null;
  }

  function saveActiveRoute(route) {
    safeSet(KEYS.activeRoute, route);
  }

  function loadSavedPlayers() {
    try {
      const raw = safeGet(KEYS.savedPlayers);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const count =
        typeof parsed.count === 'number' && Number.isFinite(parsed.count)
          ? Math.max(3, Math.min(14, Math.floor(parsed.count)))
          : 4;
      const roster = Array.isArray(parsed.roster)
        ? parsed.roster.slice(0, 14).map((n) => (typeof n === 'string' ? n : ''))
        : [];
      return { count, roster };
    } catch (_) {
      return null;
    }
  }

  function saveSavedPlayers(data) {
    safeSet(KEYS.savedPlayers, JSON.stringify(data));
  }

  async function checkOfflineCacheStatus() {
    const total = EXPECTED_ASSETS.length;
    if (
      !('caches' in window) ||
      !('serviceWorker' in navigator) ||
      (window.location.protocol !== 'https:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1')
    ) {
      return { supported: false, ready: false, cached: 0, total };
    }

    try {
      const names = await caches.keys();
      const ownCaches = names.filter((n) => n.indexOf(CACHE_PREFIX) === 0).sort();
      if (ownCaches.length === 0) {
        return { supported: true, ready: false, cached: 0, total };
      }

      const latestName = ownCaches[ownCaches.length - 1];
      const cache = await caches.open(latestName);
      const baseHref = new URL('./', window.location.href).href;

      let cached = 0;
      for (let i = 0; i < EXPECTED_ASSETS.length; i++) {
        const assetUrl = new URL(EXPECTED_ASSETS[i], baseHref).href;
        const hit = await cache.match(assetUrl, { ignoreSearch: true });
        if (hit) cached++;
      }

      return {
        supported: true,
        ready: cached >= total,
        cached,
        total,
      };
    } catch (_) {
      return { supported: false, ready: false, cached: 0, total };
    }
  }

  async function reinstallAppPreservingState() {
    // Verify live network reachability before clearing caches so offline copies cannot break
    try {
      const pingUrl = new URL('./index.html', window.location.href);
      pingUrl.searchParams.set('ping', String(Date.now()));
      const resp = await fetch(pingUrl.href, { cache: 'no-store' });
      if (!resp.ok) return false;
    } catch (_) {
      return false;
    }

    try {
      const appScopeUrl = new URL('./', window.location.href).href;

      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (let i = 0; i < registrations.length; i++) {
          if (registrations[i].scope === appScopeUrl) {
            await registrations[i].unregister();
          }
        }
      }

      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames
            .filter((name) => name.indexOf(CACHE_PREFIX) !== -1)
            .map((name) => caches.delete(name))
        );
      }
    } catch (_) {
      // fallback to reload
    }

    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.set('reinstall', String(Date.now()));
      window.location.replace(cleanUrl.toString());
    } catch (_) {
      window.location.reload();
    }
    return true;
  }

  App.storage = {
    loadSettings,
    saveSettings,
    loadSetupPrefs,
    saveSetupPrefs,
    loadCustomNouns,
    saveCustomNouns,
    loadDigitalGame,
    saveDigitalGame,
    loadPaperMode,
    savePaperMode,
    loadDingoRecord,
    updateDingoRecord,
    loadSavedRoute,
    saveActiveRoute,
    loadSavedPlayers,
    saveSavedPlayers,
    checkOfflineCacheStatus,
    reinstallAppPreservingState,
  };
})();
