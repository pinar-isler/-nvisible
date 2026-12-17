/* INVISIBLE — Uygulama arayüzü */
(function () {
  'use strict';
  const D = window.INV_DATA;
  const { notify, speak, listen, openDialog, escapeHTML: esc } = window.A11y;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const S = () => Store.state;

  const filters = { status: 'all', type: 'all' };
  let currentView = 'map';
  let pendingLatLng = null;
  let pendingPhoto = null;

  /* ---------- Gezinme ---------- */
  function showView(name) {
    currentView = name;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    $$('.tab').forEach(t => {
      const on = t.dataset.view === name;
      t.classList.toggle('active', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    if (name === 'map') MapView.invalidate();
    if (name === 'impact') Impact.render();
    if (name === 'route' && RouteMap.map) setTimeout(() => RouteMap.map.invalidateSize(), 50);
    $('#main').focus({ preventScroll: true });
    history.replaceState(null, '', '#' + name);
  }

  /* ---------- Harita ve liste ---------- */
  function relativeTime(t) {
    const diff = Date.now() - t, day = 86400000;
    if (diff < 3600000) return 'az önce';
    if (diff < day) return Math.round(diff / 3600000) + ' saat önce';
    return Math.round(diff / day) + ' gün önce';
  }

  function visibleReports() {
    return S().reports.filter(r => (filters.status === 'all' || r.status === filters.status) && (filters.type === 'all' || r.type === filters.type));
  }

  function renderReports() {
    MapView.render(S().reports, filters);
    const list = visibleReports().sort((a, b) => (a.status === b.status ? b.createdAt - a.createdAt : a.status === 'open' ? -1 : 1));
    const open = list.filter(r => r.status === 'open').length;
    $('#listSummary').textContent = `${list.length} bildirim gösteriliyor: ${open} açık, ${list.length - open} çözüldü.`;
    $('#reportList').innerHTML = list.map(r => {
      const t = D.TYPES[r.type] || D.TYPES.other;
      return `<li><button data-open="${r.id}">
        <span class="type-ico" aria-hidden="true">${t.icon}</span>
        <span style="flex:1"><strong>${esc(r.title)}</strong><br>
          <small class="muted">${t.label} · ${relativeTime(r.createdAt)} · ${r.confirmations || 0} doğrulama</small></span>
        <span class="badge-status ${r.status}">${r.status === 'open' ? 'Açık' : '✓ Çözüldü'}</span>
      </button></li>`;
    }).join('') || '<li class="muted">Bu filtreyle eşleşen bildirim yok.</li>';
  }

  function buildLegend() {
    $('#legend').innerHTML = `
      <div><span class="badge-status open">Açık</span><span class="badge-status resolved">✓ Çözüldü</span></div>
      ${Object.values(D.TYPES).map(t => `<div>${t.icon} ${t.label}</div>`).join('')}
      <div>┅ merdivenli yol</div>`;
    const opts = '<option value="all">Tüm engel türleri</option>' +
      Object.entries(D.TYPES).map(([k, t]) => `<option value="${k}">${t.icon} ${t.label}</option>`).join('');
    $('#typeFilter').innerHTML = opts;
    $('#reportType').innerHTML = Object.entries(D.TYPES).map(([k, t]) => `<option value="${k}">${t.icon} ${t.label}</option>`).join('');
  }

  /* ---------- Bildirim oluşturma ---------- */
  function startReport() {
    if ($('#reportListPanel').hidden === false) toggleList(false);
    MapView.startPlacing();
    $('#placingHint').hidden = false;
    $('#addReportBtn').hidden = true;
  }
  function cancelPlacing() {
    MapView.stopPlacing();
    $('#placingHint').hidden = true;
    $('#addReportBtn').hidden = false;
  }
  function openReportForm(latlng) {
    cancelPlacing();
    pendingLatLng = latlng;
    pendingPhoto = null;
    $('#reportForm').reset();
    $('#photoPreview').hidden = true;
    const near = nearestPlace(latlng);
    $('#reportCoords').textContent = `Konum: ${near ? near.name + ' yakını' : ''} (${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)})`;
    const prof = S().user.profile;
    $('#reportType').value = prof === 'wheelchair' ? 'ramp' : prof === 'visual' ? 'tactile' : prof === 'hearing' ? 'hearing' : 'sidewalk';
    $('#micBtn').hidden = !(S().settings.stt && A11y.sttSupported);
    openDialog($('#reportDialog'), $('#addReportBtn'));
  }

  function nearestPlace(ll) {
    let best = null, bd = Infinity;
    D.PLACES.forEach(p => { const d = Routing.haversine(ll, p); if (d < bd) { bd = d; best = p; } });
    return bd < 120 ? best : null;
  }

  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 800, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function submitReport() {
    const title = $('#reportTitle').value.trim();
    if (!title) { notify('Lütfen kısa bir başlık yaz.'); return false; }
    const r = {
      id: Store.uid(),
      type: $('#reportType').value,
      title,
      desc: $('#reportDesc').value.trim(),
      lat: pendingLatLng.lat, lng: pendingLatLng.lng,
      status: 'open',
      severity: +($('input[name=severity]:checked') || { value: 2 }).value,
      author: S().user.name || 'Anonim',
      mine: true,
      createdAt: Date.now(),
      confirmations: 0,
      photo: pendingPhoto
    };
    Store.update(st => {
      st.reports.push(r);
      st.user.stats.reports += 1;
      if (r.photo) st.user.stats.photos += 1;
    });
    Impact.award('report', `Engel bildirdin: ${title}`);
    if (r.photo) setTimeout(() => Impact.award('photo', 'Bildirime fotoğraf ekledin'), 900);
    renderReports();
    return true;
  }

  /* ---------- Bildirim detayı ---------- */
  function openDetail(id, opener) {
    const r = S().reports.find(x => x.id === id);
    if (!r) return;
    const t = D.TYPES[r.type] || D.TYPES.other;
    const confirmed = S().confirmed.includes(r.id);
    const sev = ['', 'Düşük', 'Orta', 'Geçilemez'][r.severity || 2];
    $('#detailBody').innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <span class="badge-status ${r.status}">${r.status === 'open' ? 'Açık' : '✓ Çözüldü'}</span>
        <button class="icon-btn" data-close aria-label="Kapat">✕</button>
      </div>
      <h2 id="h-detail">${t.icon} ${esc(r.title)}</h2>
      <p class="muted small">${t.label} · Ciddiyet: ${sev} · ${esc(r.author)} · ${relativeTime(r.createdAt)}${r.resolvedAt ? ' · çözüldü ' + relativeTime(r.resolvedAt) : ''}</p>
      ${r.photo ? `<img class="detail-photo" src="${r.photo}" alt="Engelin fotoğrafı">` : ''}
      ${r.desc ? `<p>${esc(r.desc)}</p>` : ''}
      <p><strong>${r.confirmations || 0}</strong> kişi bu engeli doğruladı.</p>
      <div class="row">
        ${r.status === 'open' && !r.mine ? `<button class="btn" data-confirm ${confirmed ? 'disabled' : ''}>${confirmed ? '✓ Doğruladın' : '🤝 Ben de gördüm (+2)'}</button>` : ''}
        ${r.status === 'open' ? '<button class="btn primary" data-resolve>✅ Çözüldü olarak işaretle (+15)</button>' : '<button class="btn ghost" data-reopen>Hâlâ sorun var, yeniden aç</button>'}
        <button class="btn ghost" data-show>Haritada göster</button>
        ${r.mine ? '<button class="btn danger ghost" data-delete>Bildirimimi sil</button>' : ''}
      </div>`;
    const dlg = $('#detailDialog');
    const body = $('#detailBody');
    body.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) dlg.close();
      if (b.hasAttribute('data-confirm')) {
        Store.update(st => {
          const x = st.reports.find(y => y.id === id);
          x.confirmations = (x.confirmations || 0) + 1;
          st.confirmed.push(id);
          st.user.stats.confirms += 1;
        });
        Impact.award('confirm', `Bildirimi doğruladın: ${r.title}`);
        openDetail(id);
      }
      if (b.hasAttribute('data-resolve')) {
        Store.update(st => {
          const x = st.reports.find(y => y.id === id);
          x.status = 'resolved'; x.resolvedAt = Date.now();
          st.user.stats.resolves += 1;
        });
        Impact.award('resolve', `Çözülen engeli işaretledin: ${r.title}`);
        renderReports();
        openDetail(id);
      }
      if (b.hasAttribute('data-reopen')) {
        Store.update(st => { const x = st.reports.find(y => y.id === id); x.status = 'open'; delete x.resolvedAt; });
        notify('Bildirim yeniden açıldı.');
        renderReports();
        openDetail(id);
      }
      if (b.hasAttribute('data-show')) {
        dlg.close();
        showView('map');
        MapView.focus(r.lat, r.lng);
      }
      if (b.hasAttribute('data-delete')) {
        Store.update(st => { st.reports = st.reports.filter(y => y.id !== id); });
        notify('Bildirim silindi.');
        dlg.close();
        renderReports();
      }
    };
    if (!dlg.open) openDialog(dlg, opener || document.activeElement);
  }

  function toggleList(force) {
    const panel = $('#reportListPanel');
    const show = typeof force === 'boolean' ? force : panel.hidden;
    panel.hidden = !show;
    $('#toggleList').setAttribute('aria-expanded', String(show));
    if (show) panel.querySelector('h3').setAttribute('tabindex', '-1'), panel.querySelector('h3').focus();
  }

  /* ---------- Rota ---------- */
  function fillPlaceSelects() {
    const opts = D.PLACES.map(p => `<option value="${p.id}">${p.icon} ${esc(p.name)}</option>`).join('');
    $('#routeFrom').innerHTML = opts;
    $('#routeTo').innerHTML = opts;
    $('#routeFrom').value = 'iett';
    $('#routeTo').value = 'lib';
  }

  function renderRoute() {
    const from = $('#routeFrom').value, to = $('#routeTo').value, profile = $('#routeProfile').value;
    const res = Routing.findRoute({ from, to, profile, reports: S().reports, avoidOpen: $('#avoidOpen').checked });
    const out = $('#routeResult');
    const name = id => Routing.nodes[id].name;
    if (!res.ok && !res.fallback) {
      out.innerHTML = `<p class="warn" role="alert">${esc(res.reason)}</p>`;
      $('#routeMap').style.display = 'none';
      return;
    }
    const route = res.ok ? res.route : res.fallback;
    const info = route.info;
    const sh = res.shortest && res.shortest.info;
    const profLabel = D.PROFILES[profile].label;
    let compare = '';
    if (sh && profile !== 'standard') {
      const extra = info.distance - sh.distance;
      compare = extra > 5
        ? `<p class="compare muted">En kısa yol ${sh.distance} m${sh.hasStairs ? ' ve merdivenli' : ''}${sh.maxSlope > 8 ? `, %${sh.maxSlope} eğimli` : ''}. ${profLabel} profiline uygun rota ${extra} m daha uzun ama daha güvenli. Gri kesikli çizgi en kısa yolu gösterir.</p>`
        : '<p class="compare muted">Bu rota aynı zamanda en kısa yol.</p>';
    }
    out.innerHTML = `
      ${res.ok ? '' : `<p class="warn" role="alert">${esc(res.reason)}</p>`}
      <h3>${esc(name(from))} → ${esc(name(to))}</h3>
      <div class="route-summary">
        <div><b>${info.distance} m</b>mesafe</div>
        <div><b>~${info.minutes} dk</b>${profile === 'wheelchair' ? 'sandalye ile' : 'yürüyerek'}</div>
        <div><b>%${info.maxSlope}</b>en dik eğim</div>
      </div>
      <p class="small">${info.hasStairs ? '⚠️ Rotada merdiven var.' : '✅ Merdivensiz rota.'} ${profile === 'visual' ? `Rotanın %${info.tactilePct} kadarında kılavuz yüzey var.` : ''}</p>
      ${compare}
      ${info.warnings.length ? `<div class="warn"><strong>Rota üzerindeki bildirilen engeller:</strong><ul>${info.warnings.map(w => `<li>${esc(w.text)}</li>`).join('')}</ul></div>` : ''}
      <h4>Adım adım tarif</h4>
      <ol class="steps">${info.steps.map(s => `<li>${esc(s.text)}${s.notes.length ? `<br><small class="muted">${s.notes.join(' · ')}</small>` : ''}</li>`).join('')}</ol>
      <div class="row"><button class="btn" id="speakRoute">🔊 Tarifi sesli oku</button></div>`;
    RouteMap.draw($('#routeMap'), route, res.shortest, S().reports);
    const speech = `${name(from)} noktasından ${name(to)} noktasına ${info.distance} metre, yaklaşık ${info.minutes} dakika. ` + info.steps.map(s => s.text + (s.notes.length ? ' Not: ' + s.notes.join(', ') + '.' : '')).join(' ');
    $('#speakRoute').onclick = () => speak(speech, true);
    speak(speech);
    Impact.routeCreated();
  }

  /* ---------- Profil & ayarlar ---------- */
  const SETTING_IDS = {
    largeText: '#setLargeText', contrast: '#setContrast', visualAlerts: '#setVisualAlerts', tts: '#setTts',
    stt: '#setStt', reduceMotion: '#setReduceMotion', spacing: '#setSpacing'
  };

  function fillProfileForm() {
    const u = S().user, s = S().settings;
    $('#displayName').value = u.name;
    $('#userRole').value = u.role;
    const radio = $(`input[name=profile][value=${u.profile}]`);
    if (radio) radio.checked = true;
    $('#profileHint').textContent = D.PROFILES[u.profile].hint;
    Object.entries(SETTING_IDS).forEach(([k, sel]) => { $(sel).checked = !!s[k]; });
    $('#routeProfile').value = u.profile;
  }

  /** Profil seçildiğinde önerilen ayarları açar (kullanıcı sonra değiştirebilir). */
  function profileDefaults(profile, settings) {
    if (profile === 'visual') { settings.largeText = true; settings.contrast = true; settings.tts = true; }
    if (profile === 'hearing') { settings.visualAlerts = true; settings.stt = true; }
    if (profile === 'wheelchair') { /* rota ve filtre önceliği yeterli */ }
  }

  /* ---------- Başlatma ---------- */
  function init() {
    A11y.applySettings(S().settings);
    buildLegend();
    fillPlaceSelects();

    MapView.init($('#map'));
    MapView.onOpenReport = (id) => openDetail(id);
    MapView.onPick = (ll) => openReportForm(ll);
    renderReports();

    Empathy.onTry = (m) => Impact.empathyTried(m);
    Empathy.init();

    fillProfileForm();
    Impact.render();
    Store.subscribe(() => { $('#scoreChipValue').textContent = S().user.score; if (currentView === 'impact') Impact.render(); });

    // Sekmeler
    $$('.tab').forEach(t => t.addEventListener('click', () => showView(t.dataset.view)));
    $('#scoreChip').addEventListener('click', () => showView('impact'));

    // Filtreler
    $$('.seg-btn[data-status]').forEach(b => b.addEventListener('click', () => {
      filters.status = b.dataset.status;
      $$('.seg-btn[data-status]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      renderReports();
    }));
    $('#typeFilter').addEventListener('change', e => { filters.type = e.target.value; renderReports(); });
    $('#toggleList').addEventListener('click', () => toggleList());
    $('#closeList').addEventListener('click', () => { toggleList(false); $('#toggleList').focus(); });
    $('#reportList').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openDetail(b.dataset.open, b); });

    // Bildirim
    $('#addReportBtn').addEventListener('click', startReport);
    $('#cancelPlacing').addEventListener('click', cancelPlacing);
    $('#useCenterBtn').addEventListener('click', () => MapView.finishPlacing(MapView.center()));
    $('#locateBtn').addEventListener('click', () => {
      MapView.locate()
        .then(() => notify('Konumun haritada gösteriliyor.'))
        .catch(() => notify('Konum alınamadı. Konum iznini kontrol et.'));
    });
    $('#reportPhoto').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        pendingPhoto = await resizeImage(f);
        $('#photoPreview').src = pendingPhoto;
        $('#photoPreview').hidden = false;
      } catch { notify('Fotoğraf okunamadı.'); }
    });
    $('#reportDialog').addEventListener('close', () => {
      if ($('#reportDialog').returnValue === 'submit') submitReport();
      stopMic();
    });
    $('#submitReport').addEventListener('click', (e) => {
      if (!$('#reportTitle').value.trim()) { e.preventDefault(); $('#reportTitle').focus(); notify('Lütfen kısa bir başlık yaz.'); }
    });

    // Sesten metne (bildirim açıklaması)
    let micRec = null;
    function stopMic() { if (micRec) { micRec.stop(); micRec = null; } $('#micBtn').setAttribute('aria-pressed', 'false'); }
    $('#micBtn').addEventListener('click', () => {
      if (micRec) return stopMic();
      const ta = $('#reportDesc');
      const base = ta.value ? ta.value + ' ' : '';
      micRec = listen({
        onText: (txt, final) => { ta.value = base + txt; if (final) stopMic(); },
        onEnd: stopMic
      });
      if (micRec) $('#micBtn').setAttribute('aria-pressed', 'true');
    });

    // Canlı altyazı
    let capRec = null;
    $('#liveCaptionBtn').addEventListener('click', () => {
      const btn = $('#liveCaptionBtn');
      if (capRec) { capRec.stop(); capRec = null; btn.setAttribute('aria-pressed', 'false'); btn.textContent = '🎤 Canlı altyazıyı başlat'; return; }
      let finalText = '';
      capRec = listen({
        continuous: true,
        onText: (txt, final) => {
          if (final) finalText = (finalText + ' ' + txt).trim().slice(-400);
          $('#liveCaption').textContent = final ? finalText : (finalText + ' ' + txt).trim();
        },
        onEnd: () => { capRec = null; btn.setAttribute('aria-pressed', 'false'); btn.textContent = '🎤 Canlı altyazıyı başlat'; }
      });
      if (capRec) { btn.setAttribute('aria-pressed', 'true'); btn.textContent = '⏹ Altyazıyı durdur'; }
    });

    // Haritadaki "Buraya rota" düğmeleri
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-route-to]');
      if (!b) return;
      $('#routeTo').value = b.dataset.routeTo;
      if ($('#routeFrom').value === b.dataset.routeTo) $('#routeFrom').value = b.dataset.routeTo === 'gate' ? 'iett' : 'gate';
      showView('route');
      renderRoute();
    });

    // Rota
    $('#routeForm').addEventListener('submit', e => { e.preventDefault(); renderRoute(); });
    $('#swapRoute').addEventListener('click', () => {
      const a = $('#routeFrom').value; $('#routeFrom').value = $('#routeTo').value; $('#routeTo').value = a;
    });

    // Profil
    $$('input[name=profile]').forEach(r => r.addEventListener('change', () => {
      $('#profileHint').textContent = D.PROFILES[r.value].hint;
    }));
    $('#profileForm').addEventListener('submit', e => {
      e.preventDefault();
      const newProfile = ($('input[name=profile]:checked') || {}).value || 'standard';
      Store.update(st => {
        st.user.name = $('#displayName').value.trim();
        st.user.role = $('#userRole').value;
        st.user.profile = newProfile;
        Object.entries(SETTING_IDS).forEach(([k, sel]) => { st.settings[k] = $(sel).checked; });
      });
      A11y.applySettings(S().settings);
      $('#routeProfile').value = newProfile;
      notify('Profil ve ayarlar kaydedildi.');
    });
    $('#quickContrast').addEventListener('click', () => {
      Store.update(st => { st.settings.contrast = !st.settings.contrast; });
      A11y.applySettings(S().settings);
      $('#setContrast').checked = S().settings.contrast;
    });
    $('#exportData').addEventListener('click', () => {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'invisible-bildirimler.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $('#resetData').addEventListener('click', () => {
      if (!confirm('Tüm bildirimlerin, puanın ve ayarların sıfırlanacak. Emin misin?')) return;
      Store.reset();
      location.reload();
    });

    // İlk açılış
    if (!S().user.onboarded) {
      const ob = $('#onboardDialog');
      ob.addEventListener('close', () => {
        const profile = ($('input[name=obProfile]:checked') || {}).value || 'standard';
        Store.update(st => {
          st.user.onboarded = true;
          st.user.profile = profile;
          st.user.name = $('#obName').value.trim();
          profileDefaults(profile, st.settings);
        });
        A11y.applySettings(S().settings);
        fillProfileForm();
        notify(`Hoş geldin${S().user.name ? ', ' + S().user.name : ''}! ${D.PROFILES[profile].label} profili etkin.`);
      }, { once: true });
      ob.showModal();
    }

    // Klavye kısayolu: Esc ile işaret koyma modundan çık
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && MapView.placing) cancelPlacing(); });

    const start = location.hash.replace('#', '');
    if (['map', 'route', 'empathy', 'impact', 'profile'].includes(start)) showView(start);

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
