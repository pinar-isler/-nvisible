/* INVISIBLE — Etki puanı, seviyeler, rozetler ve sıralama */
(function (global) {
  'use strict';
  const D = global.INV_DATA;

  const POINTS = { report: 10, photo: 5, confirm: 2, resolve: 15, route: 1, empathyAll: 20 };
  const ROUTE_DAILY_CAP = 3;

  const LEVELS = [
    { min: 0, name: 'Gözlemci' },
    { min: 30, name: 'Farkındalık Gönüllüsü' },
    { min: 80, name: 'Erişim Savunucusu' },
    { min: 160, name: 'Kampüs Elçisi' },
    { min: 300, name: 'Değişim Öncüsü' }
  ];

  const BADGES = [
    { id: 'first_report', icon: '📍', name: 'İlk Adım', desc: 'İlk engelini bildir', test: s => s.reports >= 1 },
    { id: 'five_reports', icon: '🗺️', name: 'Haritacı', desc: '5 engel bildir', test: s => s.reports >= 5 },
    { id: 'photographer', icon: '📷', name: 'Belgeleyici', desc: '3 bildirime fotoğraf ekle', test: s => s.photos >= 3 },
    { id: 'verifier', icon: '🤝', name: 'Doğrulayıcı', desc: '5 bildirimi doğrula', test: s => s.confirms >= 5 },
    { id: 'solver', icon: '✅', name: 'Çözüm Ortağı', desc: 'Bir engelin çözüldüğünü işaretle', test: s => s.resolves >= 1 },
    { id: 'router', icon: '🧭', name: 'Rota Ustası', desc: '5 erişilebilir rota oluştur', test: s => s.routes >= 5 },
    { id: 'empathy', icon: '👓', name: 'Empati Kaşifi', desc: 'Tüm empati modlarını dene', test: s => s.empathyTried.length >= global.Empathy.ALL_MODES.length },
    { id: 'century', icon: '🏆', name: 'Yüzlük', desc: '100 puana ulaş', test: (s, score) => score >= 100 }
  ];

  function level(score) {
    let cur = LEVELS[0], next = null;
    for (let i = 0; i < LEVELS.length; i++) {
      if (score >= LEVELS[i].min) { cur = LEVELS[i]; next = LEVELS[i + 1] || null; }
    }
    const pct = next ? Math.round((score - cur.min) / (next.min - cur.min) * 100) : 100;
    return { cur, next, pct };
  }

  const Impact = {
    POINTS,

    /** Puan ekler, etkinliği kaydeder, yeni rozetleri bildirir. */
    award(kind, text, store = global.Store) {
      const pts = POINTS[kind] || 0;
      let earned = [];
      store.update(st => {
        st.user.score += pts;
        store.logActivity(text, pts);
        earned = this.checkBadges(st);
      });
      if (pts) global.A11y.notify(`+${pts} etki puanı · ${text}`);
      earned.forEach((b, i) => setTimeout(() => global.A11y.notify(`Yeni rozet: ${b.icon} ${b.name}`, { important: true }), 1400 * (i + 1)));
      return pts;
    },

    checkBadges(st) {
      const got = [];
      BADGES.forEach(b => {
        if (!st.user.badges.includes(b.id) && b.test(st.user.stats, st.user.score)) {
          st.user.badges.push(b.id);
          got.push(b);
        }
      });
      return got;
    },

    /** Rota puanı günde en fazla 3 kez verilir. */
    routeCreated() {
      const today = new Date().toISOString().slice(0, 10);
      let give = false;
      global.Store.update(st => {
        const rt = st.user.stats.routesToday;
        if (rt.date !== today) { rt.date = today; rt.count = 0; }
        st.user.stats.routes += 1;
        if (rt.count < ROUTE_DAILY_CAP) { rt.count += 1; give = true; }
      });
      if (give) this.award('route', 'Erişilebilir rota oluşturdun');
      else global.Store.update(st => this.checkBadges(st));
    },

    empathyTried(mode) {
      let completed = false;
      global.Store.update(st => {
        const tried = st.user.stats.empathyTried;
        if (!tried.includes(mode)) {
          tried.push(mode);
          if (tried.length === global.Empathy.ALL_MODES.length) completed = true;
        }
      });
      if (completed) this.award('empathyAll', 'Tüm empati modlarını denedin');
    },

    render() {
      const st = global.Store.state;
      const score = st.user.score;
      const lv = level(score);
      document.getElementById('scoreValue').textContent = score;
      document.getElementById('scoreChipValue').textContent = score;
      const ring = document.getElementById('scoreRing');
      ring.style.setProperty('--p', lv.pct);
      ring.setAttribute('aria-label', `${score} etki puanı, seviye ${lv.cur.name}`);
      document.getElementById('levelName').textContent = lv.cur.name;
      document.getElementById('levelBar').style.width = lv.pct + '%';
      document.getElementById('levelNext').textContent = lv.next
        ? `${lv.next.name} seviyesine ${lv.next.min - score} puan kaldı`
        : 'En yüksek seviyedesin, teşekkürler!';

      document.getElementById('badgeList').innerHTML = BADGES.map(b => {
        const has = st.user.badges.includes(b.id);
        return `<li class="${has ? '' : 'locked'}"><span class="b-ico" aria-hidden="true">${b.icon}</span><strong>${b.name}</strong><br><small>${b.desc}</small><span class="sr-only">${has ? ' (kazanıldı)' : ' (henüz kazanılmadı)'}</span></li>`;
      }).join('');

      const me = { name: (st.user.name || 'Sen') + ' (sen)', score, me: true };
      const board = [...D.SEED_LEADERBOARD.filter(p => p.name !== st.user.name), me].sort((a, b) => b.score - a.score);
      document.getElementById('leaderboard').innerHTML = board.map(p =>
        `<li class="${p.me ? 'me' : ''}"><span>${global.A11y.escapeHTML(p.name)}</span><span>${p.score} puan</span></li>`).join('');

      const open = st.reports.filter(r => r.status === 'open').length;
      const resolved = st.reports.length - open;
      const rate = st.reports.length ? Math.round(resolved / st.reports.length * 100) : 0;
      const confirms = st.reports.reduce((a, r) => a + (r.confirmations || 0), 0);
      document.getElementById('campusStats').innerHTML = `
        <div><b>${st.reports.length}</b>toplam bildirim</div>
        <div><b>${open}</b>açık engel</div>
        <div><b>${resolved}</b>çözülen engel</div>
        <div><b>%${rate}</b>çözüm oranı</div>
        <div><b>${confirms}</b>topluluk doğrulaması</div>`;

      const fmt = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      document.getElementById('activityList').innerHTML = st.activity.length
        ? st.activity.map(a => `<li>${global.A11y.escapeHTML(a.text)} ${a.points ? `<b>+${a.points}</b>` : ''} <span class="muted small">· ${fmt(a.at)}</span></li>`).join('')
        : '<li class="muted">Henüz etkinlik yok. İlk engelini bildirerek başla!</li>';
    }
  };

  global.Impact = Impact;
})(window);
