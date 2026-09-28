// Bezel wiring. Each control sends its in-sim G1000 H event (used when the MobiFlight WASM
// bridge is present) plus an equivalent SimConnect K-event fallback computed here.
const Controls = (() => {
  const $ = (id) => document.getElementById(id);
  const S = () => Link.state;
  const { clamp, norm360, num } = U;

  const ctl = (id, k) => Link.send({ type: 'ctl', id, unit: App.page, k });
  const kev = (name, value = 0) => Link.send({ type: 'k', name, value });

  // Rapid knob turns outpace the sim's round trip, so keep the value we last commanded
  // for a short while and build the next step on top of it.
  const pending = {};
  function base(key, fallback) {
    const p = pending[key];
    if (p && performance.now() - p.t < 600) return p.v;
    return num(S()[key], fallback);
  }
  function remember(key, v) { pending[key] = { v, t: performance.now() }; return v; }

  const hz = (mhz) => Math.round(mhz * 1e6);
  function stepFreq(v, large, dir, lo, hi, small) {
    let mhz = Math.floor(v + 1e-6), khz = Math.round((v - mhz) * 1000);
    if (large) mhz = lo + ((mhz - lo + dir + (hi - lo + 1)) % (hi - lo + 1));
    else khz = (khz + dir * small + 1000) % 1000;
    return mhz + khz / 1000;
  }

  let toastT = 0;
  function needsBridge(what) {
    if (Link.status.bridge || performance.now() - toastT < 8000) return;
    toastT = performance.now();
    App.toast(`${what} drives the in-sim G1000 — install the MobiFlight WASM module (see ?)`);
  }

  function activeMap() {
    return App.page === 'MFD' ? MFD.map : (PFD.opts.inset ? App.insetMap : null);
  }

  function init() {
    // ---------- NAV ----------
    Input.knob($('kNavVol'), { onTurn: (d) => ctl(d > 0 ? 'NAV_VOL_INC' : 'NAV_VOL_DEC') });
    Input.key($('bNavXfer'), { onPress: () => ctl('NAV_SWAP', [[TopBar.tuning.nav === 1 ? 'NAV1_RADIO_SWAP' : 'NAV2_RADIO_SWAP', 0]]) });
    const navTune = (large) => (d) => {
      const n = TopBar.tuning.nav, key = `nav${n}s`;
      const v = remember(key, stepFreq(base(key, 108), large, d, 108, 117, 50));
      ctl(`NAV_${large ? 'LARGE' : 'SMALL'}_${d > 0 ? 'INC' : 'DEC'}`, [[`NAV${n}_STBY_SET_HZ`, hz(v)]]);
    };
    const navPush = () => { TopBar.tuning.nav = TopBar.tuning.nav === 1 ? 2 : 1; ctl('NAV_PUSH'); };
    Input.knob($('kNavOuter'), { onTurn: navTune(true), onPush: navPush });
    Input.knob($('kNavInner'), { onTurn: navTune(false), onPush: navPush });

    // ---------- HDG ----------
    Input.knob($('kHdg'), {
      onTurn: (d) => kev(d > 0 ? 'HEADING_BUG_INC' : 'HEADING_BUG_DEC'),
      onPush: () => kev('HEADING_BUG_SET', Math.round(norm360(num(S().hdg))) || 360),
    });

    // ---------- ALT SEL (outer 1000 ft, inner 100 ft) ----------
    const altTune = (step) => (d) => {
      const v = remember('altBug', clamp(Math.round((base('altBug', 0) + d * step) / 100) * 100, 0, 50000));
      kev('AP_ALT_VAR_SET_ENGLISH', v);
    };
    Input.knob($('kAltOuter'), { onTurn: altTune(1000) });
    Input.knob($('kAltInner'), { onTurn: altTune(100) });

    // ---------- AFCS keys ----------
    const AP = {
      AP: () => kev('AP_MASTER'),
      FD: () => kev('TOGGLE_FLIGHT_DIRECTOR'),
      HDG: () => kev('AP_PANEL_HEADING_HOLD'),
      ALT: () => kev('AP_ALT_HOLD'), // holds current altitude (the PANEL variant holds the selected one)
      NAV: () => kev('AP_NAV1_HOLD'),
      VNV: () => needsBridge('VNV'),
      APR: () => kev('AP_APR_HOLD'),
      BC: () => kev('AP_BC_HOLD'),
      VS: () => kev('AP_PANEL_VS_HOLD'),
      FLC: () => kev('FLIGHT_LEVEL_CHANGE'),
      NOSEUP: () => (S().apFlc ? kev('AP_SPD_VAR_DEC') : kev('AP_VS_VAR_INC')),
      NOSEDN: () => (S().apFlc ? kev('AP_SPD_VAR_INC') : kev('AP_VS_VAR_DEC')),
    };
    document.querySelectorAll('[data-ap]').forEach((b) => Input.key(b, { onPress: AP[b.dataset.ap] }));

    // ---------- COM ----------
    Input.knob($('kComVol'), { onTurn: (d) => ctl(d > 0 ? 'COM_VOL_INC' : 'COM_VOL_DEC') });
    Input.key($('bComXfer'), {
      onPress: () => ctl('COM_SWAP', [[TopBar.tuning.com === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP', 0]]),
      onLong: () => { ctl('COM_SWAP_LONG', [['COM_RADIO_SET_HZ', 121500000]]); App.toast('COM1 121.500 EMERGENCY'); },
      longMs: 2000,
    });
    const comTune = (large) => (d) => {
      const n = TopBar.tuning.com, key = `com${n}s`;
      const v = remember(key, stepFreq(base(key, 118), large, d, 118, 136, 25));
      ctl(`COM_${large ? 'LARGE' : 'SMALL'}_${d > 0 ? 'INC' : 'DEC'}`, [[n === 1 ? 'COM_STBY_RADIO_SET_HZ' : 'COM2_STBY_RADIO_SET_HZ', hz(v)]]);
    };
    const comPush = () => { TopBar.tuning.com = TopBar.tuning.com === 1 ? 2 : 1; ctl('COM_PUSH'); };
    Input.knob($('kComOuter'), { onTurn: comTune(true), onPush: comPush });
    Input.knob($('kComInner'), { onTurn: comTune(false), onPush: comPush });

    // ---------- CRS / BARO ----------
    Input.knob($('kBaro'), { onTurn: (d) => ctl(d > 0 ? 'BARO_INC' : 'BARO_DEC', [[d > 0 ? 'KOHLSMAN_INC' : 'KOHLSMAN_DEC', 0]]) });
    Input.knob($('kCrs'), {
      onTurn: (d) => {
        const v = remember('obs1', norm360(Math.round(base('obs1', 0)) + d));
        ctl(d > 0 ? 'CRS_INC' : 'CRS_DEC', [['VOR1_SET', Math.round(v)]]);
      },
      onPush: () => {
        const s = S();
        const target = s.nav1Valid ? norm360(num(s.radial1) + 180) : norm360(num(s.hdg));
        ctl('CRS_PUSH', [['VOR1_SET', Math.round(target)]]);
      },
    });

    // ---------- RANGE / joystick ----------
    Input.knob($('kRange'), {
      onTurn: (d) => { ctl(d > 0 ? 'RANGE_INC' : 'RANGE_DEC'); const m = activeMap(); if (m) m.zoom(d); },
      // PUSH PAN: re-center the map on the aircraft and follow it again
      onPush: () => { ctl('JOY_PUSH'); const m = activeMap(); if (m) m.setFollow(true); },
    });
    const PAN = { UP: [0, -90], DOWN: [0, 90], LEFT: [-90, 0], RIGHT: [90, 0] };
    document.querySelectorAll('[data-joy]').forEach((b) => Input.key(b, {
      onPress: () => { const dir = b.dataset.joy; ctl(`JOY_${dir}`); const m = activeMap(); if (m) m.pan(...PAN[dir]); },
    }));

    // ---------- FMS keys ----------
    const fmsKey = {
      DIRECTTO: () => { ctl('DIRECTTO'); needsBridge('Direct-To'); },
      MENU: () => { ctl('MENU'); needsBridge('MENU'); },
      FPL: () => { ctl('FPL'); needsBridge('FPL'); },
      PROC: () => { ctl('PROC'); needsBridge('PROC'); },
      CLR: () => {
        ctl('CLR');
        if (PFD.getXpdrEntry() != null) { PFD.setXpdrEntry(null); Softkeys.reset(App.page); } else Windows.clr();
      },
      ENT: () => { ctl('ENT'); Windows.ent(); },
    };
    document.querySelectorAll('[data-fms]').forEach((b) => {
      const id = b.dataset.fms;
      const opts = { onPress: fmsKey[id] };
      if (id === 'CLR') {
        opts.onLong = () => {
          ctl('CLR_LONG');
          const m = activeMap();
          if (m) { m.setFollow(true); }
          Windows.clr();
        };
        opts.longMs = 1500;
      }
      Input.key(b, opts);
    });

    Input.knob($('kFmsOuter'), { onTurn: (d) => { ctl(d > 0 ? 'FMS_OUTER_INC' : 'FMS_OUTER_DEC'); Windows.fms(true, d); } });
    Input.knob($('kFmsInner'), {
      onTurn: (d) => { ctl(d > 0 ? 'FMS_INNER_INC' : 'FMS_INNER_DEC'); Windows.fms(false, d); },
      onPush: () => ctl('FMS_PUSH'),
    });
  }

  return { init };
})();
