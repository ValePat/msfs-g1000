const Link = (() => {
  const state = {};
  const status = { socket: false, sim: false, bridge: false };
  let airports = [];
  const listeners = { status: [], airports: [] };
  let ws = null;
  let retry = null;

  function connect() {
    clearTimeout(retry);
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);
    ws.onopen = () => { status.socket = true; emit('status'); };
    ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === 'delta') Object.assign(state, m.data);
      else if (m.type === 'state') Object.assign(state, m.data);
      else if (m.type === 'status') { status.sim = m.sim; status.bridge = m.bridge; emit('status'); }
      else if (m.type === 'airports') { airports = m.list; emit('airports'); }
    };
    ws.onclose = () => {
      status.socket = false; status.sim = false; status.bridge = false;
      emit('status');
      retry = setTimeout(connect, 1500);
    };
    ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
  }

  function emit(type) { listeners[type].forEach((fn) => fn()); }
  function on(type, fn) { listeners[type].push(fn); }
  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  const demo = window.G1000_DEMO;
  if (demo) {
    // demo mode: canned data, never talks to the server (so it can't touch a running sim)
    Object.assign(state, demo.state);
    Object.assign(status, { socket: true, sim: true, bridge: false });
    airports = demo.airports;
  } else {
    // iPad suspends sockets when the screen locks / app is backgrounded
    document.addEventListener('visibilitychange', () => { if (!document.hidden) connect(); });
    window.addEventListener('pageshow', connect);
    connect();
  }
  return { state, status, on, send, get airports() { return airports; } };
})();
