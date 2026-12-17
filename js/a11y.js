/* INVISIBLE — Erişilebilirlik yardımcıları: ayarlar, uyarılar, sesli okuma, sesten metne */
(function (global) {
  'use strict';
  const root = document.documentElement;

  function applySettings(s) {
    root.classList.toggle('large-text', !!s.largeText);
    root.classList.toggle('contrast', !!s.contrast);
    root.classList.toggle('reduce-motion', !!s.reduceMotion);
    root.classList.toggle('spacing', !!s.spacing);
    const qc = document.getElementById('quickContrast');
    if (qc) qc.setAttribute('aria-pressed', String(!!s.contrast));
  }

  let toastTimer;
  /** Ekranda kısa bildirim gösterir; görsel uyarılar açıksa ekran yanıp söner ve titreşir. */
  function notify(message, { important = false } = {}) {
    const t = document.getElementById('toast');
    t.textContent = message;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);

    const s = global.Store.state.settings;
    if (s.visualAlerts || important) {
      const f = document.getElementById('flash');
      f.classList.remove('on');
      void f.offsetWidth; // animasyonu yeniden başlat
      f.classList.add('on');
      if (navigator.vibrate) navigator.vibrate(important ? [120, 80, 120] : 90);
    }
  }

  /** Metni Türkçe sesle okur (Web Speech API). */
  function speak(text, force) {
    if (!('speechSynthesis' in window)) return false;
    if (!force && !global.Store.state.settings.tts) return false;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    u.rate = 0.95;
    const tr = window.speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith('tr'));
    if (tr) u.voice = tr;
    window.speechSynthesis.speak(u);
    return true;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  /**
   * Sesten metne: mikrofonu dinler, sonuçları onText(metin, kesinMi) ile iletir.
   * Döndürdüğü nesnenin stop() metodu dinlemeyi bitirir.
   */
  function listen({ onText, onEnd, continuous = false }) {
    if (!Recognition) {
      notify('Tarayıcın sesten metne özelliğini desteklemiyor. Chrome veya Safari deneyebilirsin.');
      return null;
    }
    const rec = new Recognition();
    rec.lang = 'tr-TR';
    rec.interimResults = true;
    rec.continuous = continuous;
    rec.onresult = (e) => {
      let finalText = '', interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
      }
      if (finalText) onText(finalText.trim(), true);
      else if (interim) onText(interim.trim(), false);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed') notify('Mikrofon izni verilmedi.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') notify('Ses tanıma hatası: ' + e.error);
    };
    rec.onend = () => onEnd && onEnd();
    try { rec.start(); } catch (err) { return null; }
    return rec;
  }

  /** Bir diyalog kapandığında odağı açan öğeye geri verir. */
  function openDialog(dlg, opener) {
    dlg.showModal();
    dlg.addEventListener('close', () => { if (opener && opener.focus) opener.focus(); }, { once: true });
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  global.A11y = { applySettings, notify, speak, listen, openDialog, escapeHTML, sttSupported: !!Recognition };
})(window);
