// Moving map (used full-size on the MFD and as the PFD inset) + MFD engine indication strip.
const RANGES = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500];

const TILES = {
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', sub: '', filter: 'brightness(0.85)', maxNative: 16,
  },
  topo: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', sub: '', filter: 'brightness(0.55) contrast(1.15) saturate(1.2)',
  },
  sat: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', sub: '', filter: 'brightness(0.75)',
  },
};

function MapView(elId, { inset = false } = {}) {
  const el = document.getElementById(elId);
  const map = L.map(el, {
    zoomControl: false, attributionControl: !inset, zoomSnap: 0, zoomDelta: 0.5,
    dragging: !inset, touchZoom: inset ? false : 'center', scrollWheelZoom: false, doubleClickZoom: false,
    boxZoom: false, keyboard: false, inertia: false, fadeAnimation: false, bounceAtZoomLimits: false,
    center: [47.45, -122.31], zoom: 10,
  });
  if (map.attributionControl) map.attributionControl.setPrefix(false);

  let tileLayer = null, tileKey = null;
  function setTiles(key) {
    if (key === tileKey) return;
    tileKey = key;
    if (tileLayer) map.removeLayer(tileLayer);
    const t = TILES[key];
    tileLayer = L.tileLayer(t.url, {
      subdomains: t.sub || 'abc', attribution: t.attr, maxZoom: 18, maxNativeZoom: t.maxNative || 18,
      keepBuffer: 4, updateWhenIdle: false,
    });
    tileLayer.addTo(map);
    el.querySelector('.leaflet-tile-pane').style.filter = t.filter;
  }
  setTiles('dark');

  const leg = L.polyline([], { color: '#ff00ff', weight: 4, opacity: 1, interactive: false }).addTo(map);
  const trail = L.polyline([], { color: '#00ffff', weight: 2, opacity: 0.6, interactive: false }).addTo(map);
  const aptLayer = L.layerGroup().addTo(map);

  const icon = L.divIcon({
    className: 'ownship',
    html: '<svg width="44" height="44" viewBox="-22 -22 44 44" style="overflow:visible"><path d="M0 -20 L3 -16 L3 -5 L19 4 L19 8 L3 4 L3 13 L8 17 L8 20 L0 17 L-8 20 L-8 17 L-3 13 L-3 4 L-19 8 L-19 4 L-3 -5 L-3 -16 Z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>',
    iconSize: [44, 44], iconAnchor: [22, 22],
  });
  const own = L.marker([47.45, -122.31], { icon, interactive: false, keyboard: false }).addTo(map);

  let rangeIdx = inset ? 9 : 12; // 5 NM inset, 20 NM MFD
  let follow = true;
  let lastPos = null;
  let trailPts = [];
  let lastTrailT = 0;
  let showApts = true;
  let showTrail = false;

  // Our own setView/setZoom calls vs. the user's pinch gesture
  let programmatic = false, userZooming = false;

  function setFollowMode(v) {
    follow = v;
    // pinch zooms around the aircraft while following, around the fingers while panned
    if (!inset) map.options.touchZoom = v ? 'center' : true;
  }
  map.on('dragstart', () => setFollowMode(false));
  map.on('zoomstart', () => { if (!programmatic) userZooming = true; });
  map.on('zoomend', () => {
    if (!userZooming) return;
    userZooming = false;
    rangeIdx = nearestRange();
    applyView(true); // snap to the closest G1000 range step
  });

  const halfHeight = () => el.clientHeight / 2 || 300;
  const mppAt = (lat, z) => (156543.03392 * Math.cos(lat * Math.PI / 180)) / 2 ** z;
  function zoomFor(lat) {
    const mpp = (RANGES[rangeIdx] * 1852) / halfHeight();
    return Math.log2((156543.03392 * Math.cos(lat * Math.PI / 180)) / mpp);
  }
  function nearestRange() {
    const lat = map.getCenter().lat;
    const nm = (halfHeight() * mppAt(lat, map.getZoom())) / 1852;
    let best = 0;
    RANGES.forEach((r, i) => { if (Math.abs(Math.log(r / nm)) < Math.abs(Math.log(RANGES[best] / nm))) best = i; });
    return best;
  }
  function applyView(force) {
    if (!lastPos) return;
    const z = zoomFor(lastPos[0]);
    programmatic = true;
    if (follow) map.setView(lastPos, z, { animate: false });
    else if (force) map.setZoom(z, { animate: false });
    programmatic = false;
  }

  function update(s) {
    if (s.lat == null || s.lon == null || (s.lat === 0 && s.lon === 0)) return;
    lastPos = [s.lat, s.lon];
    own.setLatLng(lastPos);
    const svgEl = own.getElement() && own.getElement().firstChild;
    if (svgEl) svgEl.style.transform = `rotate(${U.num(s.hdgTrue).toFixed(1)}deg)`;
    if (follow && !userZooming) applyView(false);

    if (s.wpNext && s.wpNextLat != null && Math.abs(s.wpNextLat) > 0.0001) {
      const pts = (s.wpPrev && Math.abs(U.num(s.wpPrevLat)) > 0.0001)
        ? [[s.wpPrevLat, s.wpPrevLon], [s.wpNextLat, s.wpNextLon]]
        : [lastPos, [s.wpNextLat, s.wpNextLon]];
      leg.setLatLngs(pts);
    } else leg.setLatLngs([]);

    const now = Date.now();
    if (showTrail && now - lastTrailT > 2000) {
      lastTrailT = now;
      trailPts.push(lastPos);
      if (trailPts.length > 1500) trailPts.shift();
      trail.setLatLngs(trailPts);
    }
  }

  function setAirports(list) {
    aptLayer.clearLayers();
    if (!showApts) return;
    list.slice(0, inset ? 20 : 60).forEach((a) => {
      L.marker([a.lat, a.lon], {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'apt', html: `<i></i><span>${a.icao}</span>`, iconSize: [12, 12], iconAnchor: [6, 6] }),
      }).addTo(aptLayer);
    });
  }

  return {
    map, update, setTiles, setAirports,
    get tiles() { return tileKey; },
    range: () => RANGES[rangeIdx],
    zoom(dir) { rangeIdx = U.clamp(rangeIdx + dir, 0, RANGES.length - 1); applyView(true); },
    pan(dx, dy) { setFollowMode(false); map.panBy([dx, dy], { animate: false }); },
    get follow() { return follow; },
    setFollow(v) { setFollowMode(v); applyView(true); },
    toggleAirports() { showApts = !showApts; setAirports(Link.airports); return showApts; },
    toggleTrail() { showTrail = !showTrail; if (!showTrail) { trailPts = []; trail.setLatLngs([]); } return showTrail; },
    get trail() { return showTrail; },
    get airports() { return showApts; },
    invalidate() { map.invalidateSize(false); applyView(true); },
  };
}

const MFD = (() => {
  const svg = document.getElementById('mfdSvg');
  const { el, text, setText, setAttr, num, clamp } = U;
  let map = null;

  // ---------- EIS strip (C172-style ENGINE page) ----------
  el('rect', { x: 0, y: 58, width: 164, height: 682, fill: '#000' }, svg);
  el('line', { x1: 164, y1: 58, x2: 164, y2: 740, stroke: '#8c8c8c', 'stroke-width': 2 }, svg);
  text(svg, 82, 80, 'ENGINE', { fill: '#fff', 'font-size': 15, 'text-anchor': 'middle' });

  // RPM dial
  const RC = { x: 82, y: 160, r: 56 };
  const rpmAng = (v) => -125 + (clamp(v, 0, 3000) / 3000) * 250;
  const arcPath = (a1, a2, r) => {
    const p = (a) => [RC.x + r * Math.sin(a * Math.PI / 180), RC.y - r * Math.cos(a * Math.PI / 180)];
    const [x1, y1] = p(a1), [x2, y2] = p(a2);
    return `M${x1} ${y1} A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  };
  el('path', { d: arcPath(rpmAng(0), rpmAng(3000), RC.r), stroke: '#fff', 'stroke-width': 2, fill: 'none' }, svg);
  el('path', { d: arcPath(rpmAng(2100), rpmAng(2700), RC.r - 4), stroke: '#00ff00', 'stroke-width': 8, fill: 'none' }, svg);
  el('path', { d: arcPath(rpmAng(2700), rpmAng(3000), RC.r - 4), stroke: '#ff0000', 'stroke-width': 8, fill: 'none' }, svg);
  [0, 500, 1000, 1500, 2000, 2500, 3000].forEach((v) => {
    const a = rpmAng(v) * Math.PI / 180;
    el('line', { x1: RC.x + RC.r * Math.sin(a), y1: RC.y - RC.r * Math.cos(a), x2: RC.x + (RC.r - 10) * Math.sin(a), y2: RC.y - (RC.r - 10) * Math.cos(a), stroke: '#fff', 'stroke-width': 2 }, svg);
  });
  const rpmNeedle = el('path', { d: `M${RC.x - 3} ${RC.y} L${RC.x} ${RC.y - RC.r + 6} L${RC.x + 3} ${RC.y} Z`, fill: '#fff' }, svg);
  text(svg, RC.x, RC.y + 22, 'RPM', { fill: '#fff', 'font-size': 14, 'text-anchor': 'middle' });
  const rpmT = text(svg, RC.x, RC.y + 46, '', { fill: '#fff', 'font-size': 24, 'text-anchor': 'middle', 'font-weight': 600 });

  // horizontal bar gauges
  function bar(y, label, min, max, segs, unitFmt) {
    text(svg, 8, y, label, { fill: '#fff', 'font-size': 13 });
    const valT = text(svg, 156, y, '', { fill: '#fff', 'font-size': 15, 'text-anchor': 'end' });
    const bx = 12, bw = 140, by = y + 10;
    el('rect', { x: bx, y: by, width: bw, height: 6, fill: '#404040' }, svg);
    segs.forEach(([a, b, c]) => {
      el('rect', { x: bx + ((a - min) / (max - min)) * bw, y: by, width: ((b - a) / (max - min)) * bw, height: 6, fill: c }, svg);
    });
    const ptr = el('path', { d: `M0 ${by - 1} L-6 ${by - 11} L6 ${by - 11} Z`, fill: '#fff' }, svg);
    return (v, valid = true) => {
      if (!valid || v == null) { setText(valT, '---'); setAttr(ptr, 'transform', 'translate(-100 0)'); return; }
      setText(valT, unitFmt ? unitFmt(v) : String(Math.round(v)));
      setAttr(ptr, 'transform', `translate(${(bx + ((clamp(v, min, max) - min) / (max - min)) * bw).toFixed(1)} 0)`);
    };
  }
  const gFF = bar(250, 'FFLOW GPH', 0, 20, [[0, 12, '#00ff00']], (v) => v.toFixed(1));
  const gOP = bar(292, 'OIL PRES', 0, 115, [[0, 20, '#ff0000'], [50, 90, '#00ff00'], [100, 115, '#ff0000']]);
  const gOT = bar(334, 'OIL TEMP', 0, 250, [[100, 245, '#00ff00'], [245, 250, '#ff0000']]);
  const gEGT = bar(376, 'EGT', 800, 1650, [], (v) => '');
  const gVAC = bar(418, 'VAC', 3, 7, [[4.5, 5.5, '#00ff00']], (v) => v.toFixed(1));

  // fuel quantity (L and R pointers on one scale)
  text(svg, 8, 470, 'FUEL QTY GAL', { fill: '#fff', 'font-size': 13 });
  const fx = 12, fw = 140, fy = 492;
  el('rect', { x: fx, y: fy, width: fw, height: 6, fill: '#404040' }, svg);
  el('rect', { x: fx, y: fy, width: fw * (5 / 30), height: 6, fill: '#ff0000' }, svg);
  el('rect', { x: fx + fw * (5 / 30), y: fy, width: fw * (8 / 30), height: 6, fill: '#ffcc00' }, svg);
  el('rect', { x: fx + fw * (13 / 30), y: fy, width: fw * (17 / 30), height: 6, fill: '#00ff00' }, svg);
  [0, 10, 20, 30].forEach((v) => text(svg, fx + fw * (v / 30), fy + 22, v === 30 ? 'F' : String(v), { fill: '#fff', 'font-size': 12, 'text-anchor': 'middle' }));
  const fuelL = el('g', {}, svg);
  el('path', { d: `M0 ${fy - 1} L-7 ${fy - 13} L7 ${fy - 13} Z`, fill: '#fff' }, fuelL);
  text(fuelL, 0, fy - 15, 'L', { fill: '#fff', 'font-size': 11, 'text-anchor': 'middle' });
  const fuelR = el('g', {}, svg);
  el('path', { d: `M0 ${fy + 7} L-7 ${fy + 19} L7 ${fy + 19} Z`, fill: '#fff' }, fuelR);
  text(fuelR, 0, fy + 31, 'R', { fill: '#fff', 'font-size': 11, 'text-anchor': 'middle' });

  // electrical
  el('line', { x1: 8, y1: 560, x2: 156, y2: 560, stroke: '#8c8c8c' }, svg);
  text(svg, 82, 580, 'ELECTRICAL', { fill: '#fff', 'font-size': 13, 'text-anchor': 'middle' });
  text(svg, 8, 606, 'BUS', { fill: '#fff', 'font-size': 13 });
  text(svg, 60, 606, 'M', { fill: '#fff', 'font-size': 13 });
  const voltsT = text(svg, 150, 606, '', { fill: '#fff', 'font-size': 17, 'text-anchor': 'end' });
  text(svg, 8, 634, 'BATT', { fill: '#fff', 'font-size': 13 });
  text(svg, 60, 634, 'M', { fill: '#fff', 'font-size': 13 });
  const ampsT = text(svg, 150, 634, '', { fill: '#fff', 'font-size': 17, 'text-anchor': 'end' });
  text(svg, 8, 690, 'FLAPS', { fill: '#fff', 'font-size': 13 });
  const flapsT = text(svg, 150, 690, '', { fill: '#fff', 'font-size': 17, 'text-anchor': 'end' });

  // ---------- map overlays ----------
  const ov = el('g', {}, svg);
  text(ov, 176, 82, 'NORTH UP', { fill: '#fff', 'font-size': 15 });
  const panT = text(ov, 176, 104, '', { fill: '#00ffff', 'font-size': 15 });
  el('rect', { x: 944, y: 702, width: 72, height: 28, fill: '#000', stroke: '#8c8c8c' }, ov);
  const rangeT = text(ov, 980, 723, '', { fill: '#fff', 'font-size': 18, 'text-anchor': 'middle' });

  function init() {
    map = MapView('mfdMap');
  }

  function update(s, st) {
    const rpm = num(s.rpm);
    setAttr(rpmNeedle, 'transform', `rotate(${rpmAng(rpm).toFixed(1)} ${RC.x} ${RC.y})`);
    setText(rpmT, String(Math.round(rpm / 10) * 10));
    setAttr(rpmT, 'fill', rpm > 2700 ? '#ff0000' : '#fff');
    gFF(s.ff, s.ff != null);
    gOP(s.oilP, s.oilP != null);
    gOT(s.oilT, s.oilT != null);
    gEGT(s.egt, s.egt != null);
    gVAC(s.vac, s.vac != null);
    const cap = (v) => (num(v) > 0 ? v : 28);
    const fpos = (q, c) => fx + fw * clamp((num(q) / cap(c)) * 30, 0, 30) / 30;
    setAttr(fuelL, 'transform', `translate(${fpos(s.fuelL, s.fuelCapL).toFixed(1)} 0)`);
    setAttr(fuelR, 'transform', `translate(${fpos(s.fuelR, s.fuelCapR).toFixed(1)} 0)`);
    setText(voltsT, s.volts != null ? s.volts.toFixed(1) : '--.-');
    setAttr(voltsT, 'fill', s.volts != null && s.volts < 24.5 ? '#ff0000' : '#fff');
    setText(ampsT, s.amps != null ? (-s.amps).toFixed(1) : '--.-');
    setText(flapsT, s.flaps != null ? `${Math.round(s.flaps)}%` : '');

    map.update(s);
    const r = map.range();
    setText(rangeT, `${r}NM`);
    setText(panT, map.follow ? '' : 'PAN');
  }

  return {
    init, update,
    get map() { return map; },
  };
})();
