const U = (() => {
  const NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, str, attrs = {}) {
    const t = el('text', { x, y, ...attrs }, parent);
    t.textContent = str;
    return t;
  }
  // Only touch the DOM when the value actually changed (keeps iPad Safari fast)
  function setText(node, str) {
    if (node.__v !== str) { node.__v = str; node.textContent = str; }
  }
  function setAttr(node, name, val) {
    const k = '__' + name;
    if (node[k] !== val) { node[k] = val; node.setAttribute(name, val); }
  }
  function show(node, on) {
    const v = on ? '' : 'none';
    if (node.__d !== v) { node.__d = v; node.style.display = v; }
  }

  const norm360 = (a) => ((a % 360) + 360) % 360;
  const pad3 = (n) => String(Math.round(norm360(n)) || 360).padStart(3, '0');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const num = (v, d = 0) => (v == null || Number.isNaN(v) ? d : v);

  function brgDist(lat1, lon1, lat2, lon2) {
    const r = Math.PI / 180;
    const p1 = lat1 * r, p2 = lat2 * r, dl = (lon2 - lon1) * r;
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    const brg = norm360(Math.atan2(y, x) / r);
    const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return { brg, dist: 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) };
  }

  function fmtTime(sec) {
    if (sec == null || !Number.isFinite(sec) || sec <= 0) return '__:__';
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  }

  return { NS, el, text, setText, setAttr, show, norm360, pad3, clamp, num, brgDist, fmtTime };
})();
