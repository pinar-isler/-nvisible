/* INVISIBLE — Yerel veri deposu (localStorage) */
(function (global) {
  'use strict';
  const KEY = 'invisible.v1';
  const listeners = new Set();

  function defaults() {
    return {
      version: 1,
      user: {
        name: '', role: 'student', profile: 'standard', score: 0, onboarded: false, badges: [],
        stats: { reports: 0, photos: 0, confirms: 0, resolves: 0, routes: 0, routesToday: { date: '', count: 0 }, empathyTried: [] }
      },
      settings: {
        largeText: false, contrast: false, visualAlerts: false, tts: false, stt: false, reduceMotion: false, spacing: false
      },
      reports: JSON.parse(JSON.stringify(global.INV_DATA.SEED_REPORTS)),
      confirmed: [],
      activity: []
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const parsed = JSON.parse(raw);
      const base = defaults();
      // Eksik alanları varsayılanlarla tamamla (sürüm yükseltmelerine dayanıklı)
      return {
        ...base, ...parsed,
        user: { ...base.user, ...parsed.user, stats: { ...base.user.stats, ...(parsed.user && parsed.user.stats) } },
        settings: { ...base.settings, ...parsed.settings }
      };
    } catch (e) {
      console.warn('Kayıtlı veri okunamadı, sıfırlanıyor', e);
      return defaults();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      // Fotoğraflar kotayı doldurmuş olabilir: en eski fotoğrafları silip tekrar dene
      const withPhoto = state.reports.filter(r => r.photo);
      if (withPhoto.length) {
        withPhoto[0].photo = null;
        return save();
      }
      console.error('Kaydedilemedi', e);
    }
    listeners.forEach(fn => fn(state));
  }

  const Store = {
    get state() { return state; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    update(mutator) { mutator(state); save(); },
    reset() { state = defaults(); save(); },
    uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    logActivity(text, points) {
      state.activity.unshift({ text, points: points || 0, at: Date.now() });
      state.activity = state.activity.slice(0, 30);
    },
    exportJSON() {
      return JSON.stringify({ exportedAt: new Date().toISOString(), reports: state.reports, user: state.user }, null, 2);
    }
  };

  global.Store = Store;
})(window);
