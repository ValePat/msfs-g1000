// PFD pop-up windows driven by the FMS knob / ENT / CLR, like the real unit.
const Windows = (() => {
  const layer = document.getElementById('winLayer');
  let open = null;   // 'tmr' | 'nrst' | 'alerts'
  let cursor = 0;
  const timer = { running: false, start: 0, acc: 0, action: 0 };
  const TIMER_ACTIONS = ['Start?', 'Stop?', 'Reset?'];

  const box = document.createElement('div');
  box.className = 'g-win';
  box.style.cssText = 'left:716px;top:470px;width:302px;height:236px;display:none';
  layer.appendChild(box);

  function timerSec() {
    return Math.floor((timer.acc + (timer.running ? Date.now() - timer.start : 0)) / 1000);
  }
  function hms(t) {
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  function rowsFor() {
    if (open === 'tmr') {
      const r = [{ html: `<span>Timer</span><span>${hms(timerSec())}</span><span class="cy">${TIMER_ACTIONS[timer.action]}</span>` }];
      PFD.vspeeds.forEach((v) => {
        const name = { Y: 'Vy', G: 'Glide', X: 'Vx', R: 'Vr' }[v.k];
        r.push({ html: `<span>${name}</span><span class="cy">${v.v}KT</span><span class="${v.on ? 'gr' : 'dim'}">${v.on ? 'On' : 'Off'}</span>` });
      });
      return { title: 'References', rows: r };
    }
    if (open === 'nrst') {
      const s = Link.state;
      const list = Link.airports.slice(0, 5).map((a) => {
        const { brg, dist } = U.brgDist(s.lat, s.lon, a.lat, a.lon);
        const rel = U.norm360(brg - U.num(s.hdgTrue));
        return { html: `<span class="cy">${a.icao}</span><span><span style="display:inline-block;transform:rotate(${rel.toFixed(0)}deg)">↑</span> ${U.pad3(brg - U.num(s.hdgTrue) + U.num(s.hdg))}°</span><span>${dist.toFixed(1)}<span class="dim">NM</span></span>` };
      });
      if (!list.length) list.push({ html: '<span class="dim">No airports received yet</span>' });
      return { title: 'Nearest Airports', rows: list };
    }
    if (open === 'alerts') {
      const a = App.annunciations();
      const list = a.map((x) => ({ html: `<span class="${x.level === 'warn' ? 'rd' : x.level === 'caution' ? 'am' : ''}">${x.text}</span><span class="dim">${x.level.toUpperCase()}</span>` }));
      if (!list.length) list.push({ html: '<span class="dim">No active alerts</span>' });
      return { title: 'Alerts', rows: list };
    }
    return { title: '', rows: [] };
  }

  function render() {
    if (!open) { box.style.display = 'none'; return; }
    box.style.display = '';
    const { title, rows } = rowsFor();
    cursor = U.clamp(cursor, 0, Math.max(0, rows.length - 1));
    const html = `<div class="t">${title}</div>` + rows.map((r, i) => `<div class="row${i === cursor && open !== 'alerts' ? ' sel' : ''}">${r.html}</div>`).join('');
    if (box.__html !== html) { box.__html = html; box.innerHTML = html; }
  }

  function toggle(name) {
    open = open === name ? null : name;
    cursor = 0;
    if (name === 'alerts') App.ackAlerts();
    render();
  }

  // Returns true when the local window consumed the input.
  function fms(outer, dir) {
    if (!open) return false;
    if (outer) { cursor += dir; return true; }
    if (open === 'tmr') {
      if (cursor === 0) timer.action = (timer.action + (dir > 0 ? 1 : 2)) % 3;
      else { const v = PFD.vspeeds[cursor - 1]; if (v) v.on = !v.on; }
    } else cursor += dir;
    return true;
  }
  function ent() {
    if (open !== 'tmr' || cursor !== 0) return !!open;
    const a = TIMER_ACTIONS[timer.action];
    if (a === 'Start?' && !timer.running) { timer.running = true; timer.start = Date.now(); timer.action = 1; }
    else if (a === 'Stop?' && timer.running) { timer.acc += Date.now() - timer.start; timer.running = false; timer.action = 2; }
    else if (a === 'Reset?') { timer.acc = 0; timer.running = false; timer.action = 0; }
    return true;
  }
  function clr() {
    if (!open) return false;
    open = null;
    render();
    return true;
  }

  return { toggle, fms, ent, clr, render, isOpen: () => !!open, current: () => open };
})();
