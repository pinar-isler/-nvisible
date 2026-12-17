/* INVISIBLE — Profil tabanlı erişilebilir rota hesaplama (Dijkstra) */
(function (global) {
  'use strict';
  const D = global.INV_DATA;

  const R = 6371000;
  const rad = d => d * Math.PI / 180;
  function haversine(a, b) {
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {
    const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  /** Noktanın bir doğru parçasına uzaklığı (metre, küçük alanlar için düzlem yaklaşımı). */
  function distToSegment(p, a, b) {
    const kx = 111320 * Math.cos(rad(a.lat)), ky = 111320;
    const ax = 0, ay = 0, bx = (b.lng - a.lng) * kx, by = (b.lat - a.lat) * ky;
    const px = (p.lng - a.lng) * kx, py = (p.lat - a.lat) * ky;
    const len2 = bx * bx + by * by;
    let t = len2 ? ((px - ax) * bx + (py - ay) * by) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - bx * t, py - by * t);
  }

  const nodes = {};
  [...D.PLACES, ...D.JUNCTIONS].forEach(n => { nodes[n.id] = n; });
  const adj = {};
  const edges = D.EDGES.map(([a, b, attrs], i) => {
    const e = { id: i, a, b, ...attrs, stairs: !!attrs.stairs, length: haversine(nodes[a], nodes[b]) };
    (adj[a] = adj[a] || []).push(e);
    (adj[b] = adj[b] || []).push(e);
    return e;
  });

  const OBSTACLE_RADIUS = 25; // m

  /** Bir yol parçasının yakınındaki açık engel bildirimleri */
  function obstaclesOn(edge, reports) {
    return reports.filter(r => r.status === 'open' && distToSegment(r, nodes[edge.a], nodes[edge.b]) <= OBSTACLE_RADIUS);
  }

  /** Engel bildiriminin profil için çarpanı (Infinity = geçilemez) */
  function obstacleFactor(report, profile) {
    const sev = report.severity || 2;
    switch (profile) {
      case 'wheelchair':
        if (report.type === 'ramp' || report.type === 'sidewalk') return sev >= 3 ? Infinity : 2 + sev;
        return 1.2;
      case 'visual':
        if (report.type === 'tactile' || report.type === 'visual') return sev >= 3 ? 10 : 3;
        if (report.type === 'sidewalk') return 2;
        return 1.1;
      case 'hearing':
        return report.type === 'hearing' ? 1.8 : 1.1;
      default:
        return sev >= 3 ? 1.5 : 1.05;
    }
  }

  /** Profil kurallarına göre bir parçanın maliyeti */
  function edgeCost(e, profile, reports, avoidOpen) {
    let c = e.length;
    switch (profile) {
      case 'wheelchair':
        if (e.stairs || e.slope > 8) return Infinity;
        if (e.slope > 5) c *= 3;
        if (e.surface === 'rough') c *= 1.8;
        if (e.surface === 'gravel') c *= 5;
        break;
      case 'visual':
        if (!e.tactile) c *= 1.7;
        if (!e.lit) c *= 1.4;
        if (e.stairs) c *= 1.3;
        if (e.surface !== 'good') c *= 1.5;
        break;
      case 'hearing':
        if (!e.lit) c *= 1.3;
        break;
      default:
        break;
    }
    if (avoidOpen) {
      for (const r of obstaclesOn(e, reports)) {
        const f = obstacleFactor(r, profile);
        if (f === Infinity) return Infinity;
        c *= f;
      }
    }
    return c;
  }

  function dijkstra(from, to, costFn) {
    const dist = {}, prev = {}, visited = new Set();
    Object.keys(nodes).forEach(k => { dist[k] = Infinity; });
    dist[from] = 0;
    while (true) {
      let u = null, best = Infinity;
      for (const k in dist) if (!visited.has(k) && dist[k] < best) { best = dist[k]; u = k; }
      if (u === null || u === to) break;
      visited.add(u);
      for (const e of adj[u] || []) {
        const v = e.a === u ? e.b : e.a;
        const w = costFn(e);
        if (w === Infinity) continue;
        if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = { node: u, edge: e }; }
      }
    }
    if (dist[to] === Infinity) return null;
    const path = [to], used = [];
    let cur = to;
    while (cur !== from) { used.unshift(prev[cur].edge); cur = prev[cur].node; path.unshift(cur); }
    return { path, edges: used };
  }

  const SPEED = { wheelchair: 0.9, visual: 0.75, hearing: 1.3, standard: 1.3 }; // m/sn

  function turnWord(prevB, nextB) {
    let d = ((nextB - prevB + 540) % 360) - 180;
    if (Math.abs(d) < 30) return 'düz devam et';
    if (d > 0) return d > 120 ? 'geri dön (sağdan)' : 'sağa dön';
    return d < -120 ? 'geri dön (soldan)' : 'sola dön';
  }

  function placeName(id) {
    const n = nodes[id];
    return n.name || 'kavşak';
  }

  function describe(result, profile, reports) {
    const steps = [];
    const warnings = [];
    let distance = 0, seconds = 0, maxSlope = 0, tactileLen = 0;
    let prevB = null;
    result.edges.forEach((e, i) => {
      const a = result.path[i], b = result.path[i + 1];
      const B = bearing(nodes[a], nodes[b]);
      const len = Math.round(e.length);
      distance += e.length;
      const slowdown = 1 + Math.max(0, e.slope - 3) * 0.06 + (e.stairs ? 0.6 : 0) + (e.surface === 'gravel' ? 0.5 : 0);
      seconds += e.length / SPEED[profile] * slowdown;
      maxSlope = Math.max(maxSlope, e.slope);
      if (e.tactile) tactileLen += e.length;

      const lead = i === 0 ? 'Başla:' : (turnWord(prevB, B).replace(/^./, c => c.toUpperCase()) + ',');
      const notes = [];
      if (e.stairs) notes.push('merdiven var');
      if (e.slope >= 5) notes.push(`eğim yaklaşık %${e.slope}`);
      if (e.surface === 'rough') notes.push('zemin yer yer bozuk');
      if (e.surface === 'gravel') notes.push('çakıllı zemin');
      if (profile === 'visual') notes.push(e.tactile ? 'kılavuz yüzey var' : 'kılavuz yüzey yok, dikkat');
      if (!e.lit) notes.push('aydınlatma zayıf');
      const target = nodes[b].name ? `${nodes[b].name} noktasına` : 'kavşağa';
      steps.push({
        text: `${lead} ${e.name} boyunca ${len} m ilerleyerek ${target} ulaş.`,
        notes,
        edge: e
      });
      obstaclesOn(e, reports).forEach(r => {
        warnings.push({ report: r, text: `${e.name} üzerinde bildirilen engel: “${r.title}”` });
      });
      prevB = B;
    });
    // Aynı engeli bir kez göster
    const seen = new Set();
    const uniqWarnings = warnings.filter(w => !seen.has(w.report.id) && seen.add(w.report.id));
    return {
      steps, warnings: uniqWarnings,
      distance: Math.round(distance),
      minutes: Math.max(1, Math.round(seconds / 60)),
      maxSlope,
      tactilePct: distance ? Math.round(tactileLen / distance * 100) : 0,
      hasStairs: result.edges.some(e => e.stairs)
    };
  }

  /**
   * Rota bul.
   * @returns {{ok, route?, shortest?, reason?}}
   */
  function findRoute({ from, to, profile = 'standard', reports = [], avoidOpen = true }) {
    if (from === to) return { ok: false, reason: 'Başlangıç ve varış aynı.' };
    const accessible = dijkstra(from, to, e => edgeCost(e, profile, reports, avoidOpen));
    const shortest = dijkstra(from, to, e => e.length);
    if (!accessible) {
      // Engeller yüzünden kapalıysa engelleri yok sayarak tekrar dene
      const relaxed = avoidOpen ? dijkstra(from, to, e => edgeCost(e, profile, reports, false)) : null;
      return {
        ok: false,
        reason: relaxed
          ? 'Açık engeller nedeniyle bu profile uygun tamamen engelsiz bir rota bulunamadı. Aşağıdaki rota bildirilen engellerden geçiyor; yardım isteyerek ilerlemeni öneririz.'
          : 'Bu profile uygun bir rota bulunamadı. Bu, kampüste giderilmesi gereken bir erişilebilirlik boşluğudur; bildirmeyi düşün.',
        fallback: relaxed ? { ...relaxed, info: describe(relaxed, profile, reports) } : null,
        shortest: shortest ? { ...shortest, info: describe(shortest, 'standard', reports) } : null
      };
    }
    return {
      ok: true,
      route: { ...accessible, info: describe(accessible, profile, reports) },
      shortest: shortest ? { ...shortest, info: describe(shortest, 'standard', reports) } : null
    };
  }

  global.Routing = { findRoute, nodes, edges, haversine, distToSegment, obstaclesOn };
})(window);
