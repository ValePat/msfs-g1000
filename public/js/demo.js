// ?demo shows a canned flight (no MSFS needed) — used for screenshots and trying the UI.
// &page=MFD opens the MFD.
window.G1000_DEMO = new URLSearchParams(location.search).has('demo') ? {
  page: new URLSearchParams(location.search).get('page') === 'MFD' ? 'MFD' : 'PFD',
  state: {
    pitch: 4, bank: 12, hdg: 95, hdgTrue: 82, turnRate: 1.2, ball: 0.05,
    ias: 96.4, tas: 101, gs: 104, alt: 3240, vs: 520, baro: 29.98, oat: 14, windDir: 250, windSpd: 12,
    vs0: 40, vs1: 48, vc: 129, vne: 163,
    lat: 40.868, lon: -74.205, trk: 97,
    ap: 1, fd: 1, fdPitch: 5, fdBank: 14, apHdg: 1, hdgBug: 100, apVs: 1, vsBug: 500, altBug: 4500, apAltArm: 1,
    com1: 119.5, com1s: 124.85, com2: 121.9, com2s: 118.0, com1Tx: 1,
    nav1: 108.4, nav1s: 113.9, nav2: 115.7, nav2s: 110.5,
    obs1: 96, cdi1: 18, nav1Valid: 1, toFrom1: 1, gpsDrivesNav1: 1,
    wpPrev: 'KCDW', wpNext: 'KTEB', wpDist: 6.3, wpBrg: 96, wpDtk: 96, xtk: 0.2, wpEte: 218,
    wpPrevLat: 40.8752, wpPrevLon: -74.2814, wpNextLat: 40.8501, wpNextLon: -74.0608,
    xpdr: 0x4521, xpdrState: 4,
    rpm: 2380, ff: 8.6, oilP: 64, oilT: 188, egt: 1380, vac: 5.0, fuelL: 19.5, fuelR: 18.7,
    fuelCapL: 26, fuelCapR: 26, volts: 28.1, amps: -2.4, flaps: 0,
  },
  airports: [
    { icao: 'KCDW', lat: 40.8752, lon: -74.2814 }, { icao: 'KTEB', lat: 40.8501, lon: -74.0608 },
    { icao: 'KEWR', lat: 40.6925, lon: -74.1687 }, { icao: 'KMMU', lat: 40.7994, lon: -74.4149 },
    { icao: 'KLGA', lat: 40.7769, lon: -73.8740 }, { icao: 'KLDJ', lat: 40.6174, lon: -74.2446 },
    { icao: 'N07', lat: 40.9713, lon: -74.3303 }, { icao: '4N1', lat: 41.1284, lon: -74.3462 },
  ],
} : null;
