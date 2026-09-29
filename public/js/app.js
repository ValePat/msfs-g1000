const App = (() => {
  const unit = document.getElementById('unit');
  const W = 1540, H = 1020;
  const demo = window.G1000_DEMO;
  let page = demo ? demo.page : (localStorage.getItem('g1000.page') === 'MFD' ? 'MFD' : 'PFD');
  let insetMap = null;

  // ---------- fit the unit to the iPad screen ----------
  function fit() {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    const x = (vw - W * s) / 2, y = (vh - H * s) / 2;
    unit.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 250));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  fit();

  // block iOS page zoom / scroll / callouts
  ['gesturestart', 'gesturechange', 'dblclick'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.leaflet-container')) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- keep the iPad awake while flying ----------
  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch { /* not supported / denied */ }
  }
  document.addEventListener('pointerdown', keepAwake, { once: false, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });

  // ---------- page switching (PFD / MFD) ----------
  const switchBtns = document.querySelectorAll('.pageSwitch button');
  function setPage(p) {
    page = p;
    localStorage.setItem('g1000.page', p);
    document.getElementById('pfdPage').hidden = p !== 'PFD';
    document.getElementById('mfdPage').hidden = p !== 'MFD';
    switchBtns.forEach((b) => b.classList.toggle('on', b.dataset.page === p));
    if (p === 'MFD' && MFD.map) setTimeout(() => MFD.map.invalidate(), 30);
    if (p === 'PFD' && insetMap && PFD.opts.inset) setTimeout(() => insetMap.invalidate(), 30);
    if (p === 'PFD') Windows.render(); else document.querySelector('#winLayer .g-win').style.display = 'none';
  }
  switchBtns.forEach((b) => Input.key(b, { onPress: () => setPage(b.dataset.page) }));

  function setInset(on) {
    PFD.opts.inset = on;
    document.getElementById('pfdInset').style.display = on ? 'block' : 'none';
    if (on) {
      if (!insetMap) { insetMap = MapView('pfdInset', { inset: true }); insetMap.setAirports(Link.airports); }
      setTimeout(() => insetMap.invalidate(), 30);
    }
  }

  // ---------- crew alerting (CAS) ----------
  const acked = new Set();
  let current = [];
  function computeAnnunciations(s) {
    const a = [];
    if (!Link.status.sim) return a;
    if (s.oilP != null && s.oilP < 20) a.push({ text: 'OIL PRESSURE', level: 'warn' });
    if (s.volts != null && s.volts < 24.5) a.push({ text: 'LOW VOLTS', level: 'warn' });
    if (s.vac != null && s.vac < 3.5) a.push({ text: 'LOW VACUUM', level: 'caution' });
    if (s.fuelL != null && s.fuelL < 5) a.push({ text: 'LOW FUEL L', level: 'caution' });
    if (s.fuelR != null && s.fuelR < 5) a.push({ text: 'LOW FUEL R', level: 'caution' });
    for (const k of [...acked]) if (!a.find((x) => x.text === k)) acked.delete(k); // re-arm when cleared
    a.forEach((x) => { x.ack = acked.has(x.text); });
    return a;
  }
  function annunciations() { return current; }
  function ackAlerts() { current.forEach((x) => { acked.add(x.text); x.ack = true; }); }
  function unackedLevel() {
    if (current.some((x) => !x.ack && x.level === 'warn')) return 'warn';
    if (current.some((x) => !x.ack && x.level === 'caution')) return 'caution';
    return null;
  }

  // ---------- link status + toast ----------
  const dot = document.getElementById('linkDot'), linkText = document.getElementById('linkText');
  function renderStatus() {
    const st = Link.status;
    dot.className = st.sim ? 'sim' : st.socket ? 'nosim' : '';
    linkText.textContent = !st.socket ? 'NO LINK' : !st.sim ? 'NO SIM' : st.bridge ? 'SIM + G1000 LINK' : 'SIM';
    document.getElementById('bridgeNote').textContent = st.bridge
      ? 'MobiFlight WASM module detected: the bezel keys also drive the in-sim G1000 (FPL, PROC, D→, MENU, softkeys all work in the sim).'
      : 'Optional: install the free MobiFlight WASM module in your MSFS Community folder so FPL / PROC / D→ / MENU and the softkeys also drive the in-sim G1000.';
  }
  Link.on('status', renderStatus);
  renderStatus();

  let toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:absolute;left:50%;top:96px;transform:translateX(-50%);background:#000;border:2px solid #00ffff;color:#00ffff;font-size:18px;padding:6px 14px;border-radius:4px;z-index:20;white-space:nowrap;pointer-events:none';
      document.getElementById('screen').appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.display = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 3500);
  }

  // ---------- help ----------
  const help = document.getElementById('help');
  Input.key(document.getElementById('helpBtn'), { onPress: () => { help.hidden = !help.hidden; } });
  Input.key(document.getElementById('helpClose'), { onPress: () => { help.hidden = true; localStorage.setItem('g1000.help', '1'); } });
  if (!localStorage.getItem('g1000.help') && !demo) help.hidden = false;

  // ---------- boot ----------
  MFD.init();
  Controls.init();
  setPage(page);
  Link.on('airports', () => {
    if (MFD.map) MFD.map.setAirports(Link.airports);
    if (insetMap) insetMap.setAirports(Link.airports);
  });
  if (Link.airports.length) MFD.map.setAirports(Link.airports);

  // ---------- render loop (capped at ~30 fps to save battery) ----------
  let last = performance.now(), lastInset = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = (t - last) / 1000;
    if (dt < 0.03) return;
    last = t;
    const s = Link.state;
    current = computeAnnunciations(s);
    TopBar.update(s, page);
    if (page === 'PFD') {
      PFD.update(s, dt, Link.status);
      if (insetMap && PFD.opts.inset && t - lastInset > 100) { lastInset = t; insetMap.update(s); }
      Windows.render();
    } else {
      MFD.update(s, Link.status);
    }
    Softkeys.render();
  }
  requestAnimationFrame(frame);

  return {
    get page() { return page; },
    get insetMap() { return insetMap; },
    setInset, annunciations, ackAlerts, unackedLevel, toast,
  };
})();
