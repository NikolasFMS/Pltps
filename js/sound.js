(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});

  // Web Audio & Haptics feedback engine
  const sound = {
    ctx: null,
    soundEnabled: true,
    hapticsEnabled: true,

    init(settings) {
      this.soundEnabled = Boolean(settings.soundEnabled);
      this.hapticsEnabled = Boolean(settings.hapticsEnabled);
    },

    setSoundEnabled(enabled) {
      this.soundEnabled = Boolean(enabled);
    },

    setHapticsEnabled(enabled) {
      this.hapticsEnabled = Boolean(enabled);
    },

    vibrate(pattern) {
      if (!this.hapticsEnabled) return;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    },

    getContext() {
      if (!this.soundEnabled || typeof window === 'undefined') return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          try {
            this.ctx = new AudioCtx();
          } catch (_) {
            return null;
          }
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return this.ctx;
    },

    tone(freq, duration, type, volume, delay) {
      const ctx = this.getContext();
      if (!ctx) return;
      const oscType = type || 'sine';
      const vol = typeof volume === 'number' ? volume : 0.08;
      const d = typeof delay === 'number' ? delay : 0;

      const now = ctx.currentTime + d;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    tap() {
      this.vibrate(12);
      this.tone(520, 0.055, 'triangle', 0.055, 0);
    },

    cardFlip() {
      this.vibrate(18);
      this.tone(320, 0.07, 'sine', 0.06, 0);
      this.tone(480, 0.09, 'sine', 0.05, 0.04);
    },

    clueReveal() {
      this.vibrate([15, 30, 20]);
      this.tone(440, 0.12, 'triangle', 0.08, 0);
      this.tone(659.25, 0.18, 'triangle', 0.08, 0.09);
    },

    kookaburra() {
      this.vibrate([18, 25, 18, 25, 22]);
      const notes = [680, 560, 740, 590, 820];
      notes.forEach((n, i) => {
        this.tone(n, 0.08, 'triangle', 0.07, i * 0.055);
      });
    },

    roundWin() {
      this.vibrate([25, 40, 25, 40, 60]);
      this.tone(523.25, 0.14, 'triangle', 0.09, 0);
      this.tone(659.25, 0.14, 'triangle', 0.09, 0.1);
      this.tone(783.99, 0.16, 'triangle', 0.09, 0.2);
      this.tone(1046.5, 0.32, 'triangle', 0.1, 0.3);
    },

    roundLose() {
      this.vibrate([60, 40, 90]);
      this.tone(340, 0.18, 'sawtooth', 0.05, 0);
      this.tone(280, 0.2, 'sawtooth', 0.05, 0.16);
      this.tone(215, 0.35, 'sawtooth', 0.05, 0.34);
    },
  };

  // Screen Wake Lock manager
  const wakeLock = {
    supported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
    enabled: false,
    sentinel: null,

    async acquire() {
      if (!this.supported || !this.enabled || document.visibilityState !== 'visible') return;
      try {
        this.sentinel = await navigator.wakeLock.request('screen');
        this.sentinel.addEventListener('release', () => {
          this.sentinel = null;
        });
      } catch (_) {
        this.sentinel = null;
      }
    },

    async release() {
      if (this.sentinel) {
        try {
          await this.sentinel.release();
        } catch (_) {}
        this.sentinel = null;
      }
    },

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (this.enabled) {
        this.acquire();
      } else {
        this.release();
      }
    },
  };

  document.addEventListener('visibilitychange', () => {
    if (wakeLock.enabled && document.visibilityState === 'visible') {
      wakeLock.acquire();
    }
  });

  // PWA Install manager
  const ua = (navigator.userAgent || '').toLowerCase();
  const isStandalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const pwa = {
    deferredPrompt: null,
    isInstalled: isStandalone,
    isIOS: isIOS,
    onChange: null,

    async install() {
      if (!this.deferredPrompt) return false;
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        this.isInstalled = true;
        this.deferredPrompt = null;
        if (this.onChange) this.onChange();
        return true;
      }
      return false;
    },
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwa.deferredPrompt = e;
    if (pwa.onChange) pwa.onChange();
  });

  window.addEventListener('appinstalled', () => {
    pwa.isInstalled = true;
    pwa.deferredPrompt = null;
    if (pwa.onChange) pwa.onChange();
  });

  // Register Service Worker only on HTTP(S), skipping file://
  if (
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .catch(function () {});
    });
  }

  App.sound = sound;
  App.wakeLock = wakeLock;
  App.pwa = pwa;
})();
