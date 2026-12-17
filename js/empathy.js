/* INVISIBLE — Empati modları: bulanık görme, renk körlüğü, tünel görüşü */
(function (global) {
  'use strict';
  const D = global.INV_DATA;
  const COLOR_MODES = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'];
  const ALL_MODES = ['blur', ...COLOR_MODES, 'tunnel'];

  const Empathy = {
    mode: 'none',
    intensity: 50,
    onTry: null,

    init() {
      this.stage = document.getElementById('empathyStage');
      this.overlay = document.getElementById('tunnelOverlay');
      this.bar = document.getElementById('empathyBar');
      this.barText = document.getElementById('empathyBarText');
      this.info = document.getElementById('empInfo');
      this.intensityField = document.getElementById('intensityField');
      const slider = document.getElementById('empIntensity');
      const out = document.getElementById('empIntensityOut');

      document.querySelectorAll('.emp-card').forEach(card => {
        card.addEventListener('click', () => this.set(card.dataset.mode));
        card.addEventListener('keydown', e => this.arrowNav(e, card));
      });
      slider.addEventListener('input', () => {
        this.intensity = +slider.value;
        out.textContent = slider.value;
        this.apply();
      });
      document.getElementById('empathyOff').addEventListener('click', () => this.set('none'));

      const move = (x, y) => {
        this.overlay.style.setProperty('--tx', x + 'px');
        this.overlay.style.setProperty('--ty', y + 'px');
      };
      window.addEventListener('pointermove', e => move(e.clientX, e.clientY), { passive: true });
      window.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
      move(window.innerWidth / 2, window.innerHeight / 2);
      this.set('none', true);
    },

    arrowNav(e, card) {
      const cards = [...document.querySelectorAll('.emp-card')];
      const i = cards.indexOf(card);
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = cards[(i + 1) % cards.length];
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = cards[(i - 1 + cards.length) % cards.length];
      if (next) { e.preventDefault(); next.focus(); this.set(next.dataset.mode); }
    },

    set(mode, silent) {
      this.mode = mode;
      document.querySelectorAll('.emp-card').forEach(c => {
        const on = c.dataset.mode === mode;
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
      });
      const info = D.EMPATHY_INFO[mode];
      this.info.innerHTML = `<h3>${info.title}</h3><p>${info.text}</p>`;
      this.intensityField.hidden = !(mode === 'blur' || mode === 'tunnel');
      this.apply();
      if (!silent && mode !== 'none' && this.onTry) this.onTry(mode);
    },

    apply() {
      const m = this.mode;
      let filter = '';
      if (m === 'blur') filter = `blur(${(this.intensity / 100 * 6).toFixed(1)}px)`;
      else if (COLOR_MODES.includes(m)) filter = `url(#f-${m})`;
      this.stage.style.filter = filter;
      document.querySelector('.topbar').style.filter = filter;

      const tunnel = m === 'tunnel';
      this.overlay.classList.toggle('on', tunnel);
      const r = Math.round(260 - (this.intensity / 100) * 210);
      this.overlay.style.setProperty('--tr', r + 'px');

      this.bar.hidden = m === 'none';
      this.barText.textContent = m === 'none' ? '' : `Empati modu: ${D.EMPATHY_INFO[m].title}`;
    },

    ALL_MODES
  };

  global.Empathy = Empathy;
})(window);
