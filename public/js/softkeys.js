// Softkey menus modelled on the G1000 NXi PFD/MFD softkey tree.
const Softkeys = (() => {
  const bar = document.getElementById('skBar');
  const keysRow = document.getElementById('softkeys');
  const cells = [];
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('div');
    c.className = 'skl';
    c.innerHTML = '<span class="lb"></span><span class="val"></span><span class="ind"></span>';
    bar.appendChild(c);
    cells.push(c);
    const k = document.createElement('button');
    k.className = 'sk';
    k.innerHTML = '▲';
    keysRow.appendChild(k);
    Input.key(k, { onPress: () => press(i) });
    Input.key(c, { onPress: () => press(i) });
  }

  const S = () => Link.state;
  const blank = { label: '' };
  const back = { label: 'Back', back: true };
  const k = (name, value = 0) => [[name, value]];
  const BRG = ['Off', 'NAV1', 'NAV2', 'GPS'];
  let xpdrDigits = '';

  const m = {};
  m.pfdRoot = () => [
    blank,
    { label: 'Map/HSI', sub: 'mapHsi' },
    { label: 'TFC Map', toggle: 'tfc' },
    { label: 'PFD Opt', sub: 'pfdOpt' },
    { label: 'OBS', k: k('GPS_OBS_TOGGLE'), on: () => !!S().gpsObs },
    { label: 'CDI', k: k('TOGGLE_GPS_DRIVES_NAV1'), value: () => (S().gpsDrivesNav1 ? 'GPS' : (S().nav1Loc ? 'LOC1' : 'VOR1')) },
    blank,
    { label: 'XPDR', sub: 'xpdr' },
    { label: 'Ident', k: k('XPNDR_IDENT_ON') },
    { label: 'Tmr/Ref', act: () => Windows.toggle('tmr'), on: () => Windows.current() === 'tmr' },
    { label: 'Nearest', act: () => Windows.toggle('nrst'), on: () => Windows.current() === 'nrst' },
    alertsKey(),
  ];
  m.mapHsi = () => [
    blank,
    { label: 'Layout', sub: 'layout' },
    { label: 'Detail', act: () => App.insetMap && App.insetMap.toggleAirports(), on: () => !!(App.insetMap && App.insetMap.airports) },
    { label: 'WX LGND', toggle: 'wxl' },
    { label: 'Traffic', toggle: 'trf' },
    { label: 'Storm-scope', toggle: 'storm' },
    { label: 'Terrain', toggle: 'ter' },
    { label: 'Data Link', toggle: 'dl' },
    { label: 'WX Overlay', toggle: 'wxo' },
    { label: 'METAR', toggle: 'metar' },
    blank,
    back,
  ];
  m.layout = () => [
    blank,
    { label: 'Map Off', act: () => App.setInset(false), on: () => !PFD.opts.inset },
    { label: 'Inset Map', act: () => App.setInset(true), on: () => PFD.opts.inset },
    { label: 'HSI Map', act: () => App.setInset(true) },
    blank, blank, blank, blank, blank, blank, blank,
    back,
  ];
  m.pfdOpt = () => [
    blank,
    { label: 'SVT', toggle: 'svt' },
    blank,
    { label: 'Wind', sub: 'wind' },
    { label: 'DME', act: () => { PFD.opts.dme = !PFD.opts.dme; }, on: () => PFD.opts.dme },
    { label: 'Bearing 1', act: () => { PFD.opts.brg1 = (PFD.opts.brg1 + 1) % 4; }, value: () => BRG[PFD.opts.brg1] },
    { label: 'Bearing 2', act: () => { PFD.opts.brg2 = (PFD.opts.brg2 + 1) % 4; }, value: () => BRG[PFD.opts.brg2] },
    blank,
    { label: 'ALT Units', sub: 'altUnits' },
    { label: 'STD Baro', k: k('BAROMETRIC_STD_PRESSURE') },
    blank,
    back,
  ];
  m.wind = () => [
    blank, blank, blank, blank, blank,
    { label: 'Option 1', act: () => { PFD.opts.wind = 1; }, on: () => PFD.opts.wind === 1 },
    { label: 'Option 2', act: () => { PFD.opts.wind = 2; }, on: () => PFD.opts.wind === 2 },
    { label: 'Option 3', act: () => { PFD.opts.wind = 3; }, on: () => PFD.opts.wind === 3 },
    { label: 'Off', act: () => { PFD.opts.wind = 0; }, on: () => PFD.opts.wind === 0 },
    blank, blank,
    back,
  ];
  m.altUnits = () => [
    blank, blank, blank, blank, blank,
    { label: 'Meters', toggle: 'meters' },
    blank,
    { label: 'IN', act: () => { PFD.opts.baroHpa = false; }, on: () => !PFD.opts.baroHpa },
    { label: 'HPA', act: () => { PFD.opts.baroHpa = true; }, on: () => PFD.opts.baroHpa },
    blank, blank,
    back,
  ];
  m.xpdr = () => [
    blank, blank,
    { label: 'Standby', on: () => S().xpdrState === 1, xpdrMode: 1 },
    { label: 'On', on: () => S().xpdrState === 3, xpdrMode: 3 },
    { label: 'Alt', on: () => S().xpdrState === 4, xpdrMode: 4 },
    blank,
    { label: 'VFR', k: k('XPNDR_SET', 0x1200) },
    { label: 'Code', sub: 'code', act: () => { xpdrDigits = ''; PFD.setXpdrEntry(''); } },
    { label: 'Ident', k: k('XPNDR_IDENT_ON') },
    blank, blank,
    { label: 'Back', back: true },
  ];
  m.code = () => [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ label: String(d), digit: d })),
    { label: 'Ident', k: k('XPNDR_IDENT_ON') },
    { label: 'BKSP', act: () => { xpdrDigits = xpdrDigits.slice(0, -1); PFD.setXpdrEntry(xpdrDigits); } },
    { label: 'Back', back: true, act: () => { PFD.setXpdrEntry(null); } },
    blank,
  ];

  m.mfdRoot = () => [
    { label: 'Engine', sub: 'engine' },
    blank,
    { label: 'Map Opt', sub: 'mapOpt' },
    blank, blank, blank, blank, blank, blank,
    { label: 'Detail', act: () => MFD.map.toggleAirports(), value: () => (MFD.map && MFD.map.airports ? 'All' : 'DCLTR') },
    { label: 'Charts', toggle: 'charts' },
    { label: 'Checklist', toggle: 'chk' },
  ];
  m.engine = () => [
    { label: 'Engine', on: () => true },
    { label: 'Lean', toggle: 'lean' },
    { label: 'System', toggle: 'sys' },
    blank, blank, blank, blank, blank, blank, blank, blank,
    back,
  ];
  m.mapOpt = () => [
    blank,
    { label: 'Traffic', toggle: 'mtrf' },
    { label: 'Profile', toggle: 'prof' },
    { label: 'Topo', act: () => MFD.map.setTiles({ dark: 'topo', topo: 'sat', sat: 'dark' }[MFD.map.tiles]), value: () => ({ dark: 'Off', topo: 'Topo', sat: 'Sat' }[MFD.map && MFD.map.tiles]) },
    { label: 'Terrain', toggle: 'mter' },
    { label: 'Airways', toggle: 'awy' },
    { label: 'Track Vec', act: () => MFD.map.toggleTrail(), on: () => !!(MFD.map && MFD.map.trail) },
    { label: 'NEXRAD', toggle: 'nex' },
    { label: 'XM LTNG', toggle: 'ltng' },
    { label: 'METAR', toggle: 'mmetar' },
    { label: 'Legend', toggle: 'leg' },
    back,
  ];

  function alertsKey() {
    const lvl = App.unackedLevel();
    if (lvl === 'warn') return { label: 'WARNING', alert: 'warn', act: () => App.ackAlerts() };
    if (lvl === 'caution') return { label: 'CAUTION', alert: 'caution', act: () => App.ackAlerts() };
    return { label: 'Alerts', act: () => Windows.toggle('alerts'), on: () => Windows.current() === 'alerts' };
  }

  const stacks = { PFD: ['pfdRoot'], MFD: ['mfdRoot'] };
  const toggles = {};

  function items(page) {
    const st = stacks[page];
    return m[st[st.length - 1]]();
  }

  function press(i) {
    const page = App.page;
    const it = items(page)[i];
    const cell = cells[i];
    cell.classList.add('flash');
    setTimeout(() => cell.classList.remove('flash'), 120);

    let kFallback = it.k || null;
    if (it.digit != null) {
      xpdrDigits += String(it.digit);
      PFD.setXpdrEntry(xpdrDigits);
      if (xpdrDigits.length === 4) {
        kFallback = k('XPNDR_SET', parseInt(xpdrDigits, 16));
        setTimeout(() => PFD.setXpdrEntry(null), 800);
        stacks[page] = [stacks[page][0]];
      }
    }
    Link.send({ type: 'ctl', id: `SOFTKEY_${i + 1}`, unit: page, k: kFallback || undefined });

    if (!it.label) return;
    if (it.toggle) toggles[it.toggle] = !toggles[it.toggle];
    if (it.act) it.act();
    if (it.back) stacks[page].pop();
    if (it.sub) stacks[page].push(it.sub);
    if (!stacks[page].length) stacks[page].push(page === 'PFD' ? 'pfdRoot' : 'mfdRoot');
  }

  function render() {
    const list = items(App.page);
    const blinkOn = Math.floor(performance.now() / 500) % 2 === 0;
    list.forEach((it, i) => {
      const c = cells[i];
      const lb = c.children[0], val = c.children[1], ind = c.children[2];
      if (lb.__v !== it.label) { lb.__v = it.label; lb.textContent = it.label; }
      const v = it.value ? it.value() || '' : '';
      if (val.__v !== v) { val.__v = v; val.textContent = v; }
      const hasInd = !!(it.on || it.toggle);
      const on = it.on ? !!it.on() : it.toggle ? !!toggles[it.toggle] : false;
      c.classList.toggle('empty', !it.label);
      c.classList.toggle('on', on);
      ind.style.display = hasInd ? '' : 'none';
      if (it.alert) {
        c.style.background = blinkOn ? (it.alert === 'warn' ? '#ff0000' : '#ffcc00') : '#262626';
        c.style.color = blinkOn ? '#000' : (it.alert === 'warn' ? '#ff0000' : '#ffcc00');
      } else if (c.style.background) {
        c.style.background = '';
        c.style.color = '';
      }
    });
  }

  function reset(page) { stacks[page] = [page === 'PFD' ? 'pfdRoot' : 'mfdRoot']; PFD.setXpdrEntry(null); }

  return { render, press, reset };
})();
