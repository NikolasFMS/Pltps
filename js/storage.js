(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});

  const STORAGE_PREFIX = 'kto_zhe_tut_platypus_vanilka_v1_';
  const CACHE_PREFIX = 'kto-zhe-tut-platypus-vanilka';

  const KEYS = {
    customNouns: STORAGE_PREFIX + 'custom_nouns',
    digitalGame: STORAGE_PREFIX + 'digital_game',
    paperMode: STORAGE_PREFIX + 'paper_mode',
    dingoRecord: STORAGE_PREFIX + 'dingo_record',
    activeRoute: STORAGE_PREFIX + 'active_route',
    settings: STORAGE_PREFIX + 'settings',
    savedPlayers: STORAGE_PREFIX + 'saved_players',
  };

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    hapticsEnabled: true,
    keepAwake: true,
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
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    safeSet(KEYS.settings, JSON.stringify(settings));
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

  async function reinstallAppPreservingState() {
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
  }

  App.storage = {
    loadSettings,
    saveSettings,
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
    reinstallAppPreservingState,
  };
})();
