/* INVISIBLE — Leaflet harita katmanları */
(function (global) {
  'use strict';
  const D = global.INV_DATA;
  const esc = s => global.A11y.escapeHTML(s);

  const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları';

  function baseMap(el, opts = {}) {
    const map = L.map(el, { zoomControl: true, attributionControl: true, ...opts }).setView([D.CENTER.lat, D.CENTER.lng], 17);
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: TILE_ATTR }).addTo(map);
    return map;
  }

  function placeIcon(p) {
    return L.divIcon({
      className: '',
      html: `<div class="place-dot ${p.kind === 'stop' ? 'stop' : ''}"></div>`,
      iconSize: [14, 14], iconAnchor: [7, 7]
    });
  }

  function pinIcon(r) {
    const t = D.TYPES[r.type] || D.TYPES.other;
    return L.divIcon({
      className: '',
      html: `<div class="pin ${r.status}" title="${esc(t.label)}"><span>${t.icon}</span></div>`,
      iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30]
    });
  }

  const MapView = {
    map: null,
    reportLayer: null,
    placing: false,
    onPick: null,
    onOpenReport: null,
    userMarker: null,

    init(el) {
      const map = this.map = baseMap(el);
      // Yol ağı (soluk çizgiler)
      const net = L.layerGroup().addTo(map);
      global.Routing.edges.forEach(e => {
        const a = global.Routing.nodes[e.a], b = global.Routing.nodes[e.b];
        L.polyline([[a.lat, a.lng], [b.lat, b.lng]], {
          color: e.stairs ? '#7a5af8' : '#5a607a', weight: 3, opacity: .45, dashArray: e.stairs ? '2 6' : null, interactive: false
        }).addTo(net);
      });
      // Yerler
      D.PLACES.forEach(p => {
        L.marker([p.lat, p.lng], { icon: placeIcon(p), keyboard: false, title: p.name })
          .addTo(map)
          .bindTooltip(`${p.icon} ${esc(p.name)}`, { permanent: true, direction: 'right', offset: [8, 0], className: 'place-tip' })
          .bindPopup(`<strong>${p.icon} ${esc(p.name)}</strong>${p.info ? `<br>${esc(p.info)}` : ''}<br><button class="btn small" data-route-to="${p.id}">Buraya rota</button>`);
      });
      this.reportLayer = L.layerGroup().addTo(map);

      // Lejant: Leaflet kontrolü olarak sağ üstte
      const legendEl = document.querySelector('.map-legend');
      if (legendEl) {
        const ctl = L.control({ position: 'topright' });
        ctl.onAdd = () => { L.DomEvent.disableClickPropagation(legendEl); return legendEl; };
        ctl.addTo(map);
      }

      map.on('click', (ev) => {
        if (!this.placing) return;
        this.finishPlacing(ev.latlng);
      });
      // Etiketlerin yakın zoomlarda görünmesi
      const toggleTips = () => {
        el.classList.toggle('hide-tips', map.getZoom() < 17);
      };
      map.on('zoomend', toggleTips);
      toggleTips();
      return map;
    },

    render(reports, { status = 'all', type = 'all' } = {}) {
      this.reportLayer.clearLayers();
      reports
        .filter(r => (status === 'all' || r.status === status) && (type === 'all' || r.type === type))
        .forEach(r => {
          const t = D.TYPES[r.type] || D.TYPES.other;
          const m = L.marker([r.lat, r.lng], {
            icon: pinIcon(r), title: `${t.label}: ${r.title} (${r.status === 'open' ? 'açık' : 'çözüldü'})`,
            alt: r.title, riseOnHover: true
          });
          m.on('click', () => this.onOpenReport && this.onOpenReport(r.id));
          m.addTo(this.reportLayer);
        });
    },

    startPlacing() { this.placing = true; this.map.getContainer().style.cursor = 'crosshair'; },
    stopPlacing() { this.placing = false; this.map.getContainer().style.cursor = ''; },
    finishPlacing(latlng) {
      this.stopPlacing();
      if (this.onPick) this.onPick({ lat: +latlng.lat.toFixed(6), lng: +latlng.lng.toFixed(6) });
    },
    center() { return this.map.getCenter(); },

    locate() {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('Konum desteklenmiyor'));
        navigator.geolocation.getCurrentPosition(pos => {
          const ll = [pos.coords.latitude, pos.coords.longitude];
          if (this.userMarker) this.userMarker.setLatLng(ll);
          else this.userMarker = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#0b6bcb', fillOpacity: 1 }).addTo(this.map);
          this.map.setView(ll, 18);
          resolve(pos.coords);
        }, err => reject(err), { enableHighAccuracy: true, timeout: 10000 });
      });
    },

    focus(lat, lng) { this.map.setView([lat, lng], 19); },
    invalidate() { this.map && setTimeout(() => this.map.invalidateSize(), 50); }
  };

  /* --- Rota mini haritası --- */
  const RouteMap = {
    map: null, layer: null,
    ensure(el) {
      if (this.map) return;
      this.map = baseMap(el, { zoomControl: false });
      this.layer = L.layerGroup().addTo(this.map);
    },
    draw(el, primary, shortest, reports) {
      el.removeAttribute('aria-hidden');
      el.style.display = 'block';
      this.ensure(el);
      this.layer.clearLayers();
      const toLL = r => r.path.map(id => [global.Routing.nodes[id].lat, global.Routing.nodes[id].lng]);
      if (shortest && primary && shortest.path.join() !== primary.path.join()) {
        L.polyline(toLL(shortest), { color: '#9aa0b5', weight: 5, dashArray: '6 8', opacity: .9 })
          .bindTooltip('En kısa (standart) yol').addTo(this.layer);
      }
      if (primary) {
        L.polyline(toLL(primary), { color: '#ffffff', weight: 11, opacity: .9 }).addTo(this.layer);
        const line = L.polyline(toLL(primary), { color: '#4b3fd8', weight: 7 }).addTo(this.layer);
        const s = global.Routing.nodes[primary.path[0]], e = global.Routing.nodes[primary.path[primary.path.length - 1]];
        L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: '<div class="pin resolved" style="background:#0b6bcb"><span>A</span></div>', iconSize: [34, 34], iconAnchor: [17, 34] }) }).addTo(this.layer);
        L.marker([e.lat, e.lng], { icon: L.divIcon({ className: '', html: '<div class="pin open" style="background:#1b1f3b"><span>B</span></div>', iconSize: [34, 34], iconAnchor: [17, 34] }) }).addTo(this.layer);
        reports.filter(r => r.status === 'open').forEach(r => {
          L.marker([r.lat, r.lng], { icon: pinIcon(r), interactive: false, opacity: .85 }).addTo(this.layer);
        });
        setTimeout(() => { this.map.invalidateSize(); this.map.fitBounds(line.getBounds(), { padding: [30, 30] }); }, 60);
      }
    }
  };

  global.MapView = MapView;
  global.RouteMap = RouteMap;
})(window);
