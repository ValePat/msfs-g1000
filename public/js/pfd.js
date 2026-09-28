// G1000 PFD drawn on the native 1024x768 display grid.
const PFD = (() => {
  const svg = document.getElementById('pfdSvg');
  const { el, text, setText, setAttr, show, clamp, num, pad3, norm360 } = U;

  const C = { x: 460, y: 285 };     // attitude / tape reference
  const PX_DEG = 13;                 // pitch scale
  const SPD_K = 5.6;                 // px per knot
  const ALT_K = 0.55;                // px per foot
  const VSI_K = 0.0765;              // px per fpm
  const H = { x: 460, y: 594, r: 110 }; // HSI

  const opts = { inset: false, wind: 0, dme: false, brg1: 0, brg2: 0, baroHpa: false };
  const vspeeds = [
    { k: 'Y', v: 74, on: true }, { k: 'G', v: 68, on: true }, { k: 'X', v: 62, on: true }, { k: 'R', v: 55, on: true },
  ];

  const defs = el('defs', {}, svg);
  function clip(id, x, y, w, h) {
    const c = el('clipPath', { id }, defs);
    el('rect', { x, y, width: w, height: h }, c);
    return `url(#${id})`;
  }
  const sky = el('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': '#0033cc' }, sky);
  el('stop', { offset: '1', 'stop-color': '#3d8cff' }, sky);
  const gnd = el('linearGradient', { id: 'gnd', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': '#8a5a1c' }, gnd);
  el('stop', { offset: '1', 'stop-color': '#3d2508' }, gnd);

  // ================= ATTITUDE =================
  const horizon = el('g', {}, svg);
  el('rect', { x: -1200, y: -1600, width: 3400, height: 1600, fill: 'url(#sky)' }, horizon);
  el('rect', { x: -1200, y: 0, width: 3400, height: 1600, fill: 'url(#gnd)' }, horizon);
  el('line', { x1: -1200, y1: 0, x2: 2200, y2: 0, stroke: '#fff', 'stroke-width': 2 }, horizon);

  const ladderClip = el('g', { 'clip-path': clip('ladClip', C.x - 150, C.y - 175, 300, 330) }, svg);
  const ladder = el('g', {}, ladderClip);
  for (let p = -90; p <= 90; p += 2.5) {
    if (p === 0) continue;
    const y = -p * PX_DEG;
    const major = p % 10 === 0, mid = p % 5 === 0;
    const w = major ? 74 : mid ? 46 : 20;
    el('line', { x1: -w, y1: y, x2: w, y2: y, stroke: '#fff', 'stroke-width': 2 }, ladder);
    if (mid) {
      const lab = String(Math.abs(p));
      text(ladder, -w - 8, y + 7, lab, { fill: '#fff', 'font-size': 19, 'text-anchor': 'end', 'font-weight': 600 });
      text(ladder, w + 8, y + 7, lab, { fill: '#fff', 'font-size': 19, 'font-weight': 600 });
    }
    // extreme-attitude chevrons
    if (Math.abs(p) >= 50 && p % 20 === 10) {
      const s = Math.sign(p);
      el('path', { d: `M-30 ${y + s * 40} L0 ${y + s * 10} L30 ${y + s * 40}`, stroke: '#ff0000', 'stroke-width': 5, fill: 'none' }, ladder);
    }
  }

  // bank scale (fixed) — arc with ticks at 10/20/30/45/60
  const R_BANK = 205;
  const bank = el('g', {}, svg);
  const arcPt = (a, r) => [C.x + r * Math.sin(a * Math.PI / 180), C.y - r * Math.cos(a * Math.PI / 180)];
  const [ax1, ay1] = arcPt(-60, R_BANK), [ax2, ay2] = arcPt(60, R_BANK);
  el('path', { d: `M${ax1} ${ay1} A${R_BANK} ${R_BANK} 0 0 1 ${ax2} ${ay2}`, stroke: '#fff', 'stroke-width': 2, fill: 'none' }, bank);
  [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60].forEach((a) => {
    const len = Math.abs(a) === 30 || Math.abs(a) === 60 ? 20 : 11;
    if (Math.abs(a) === 45) {
      const [x, y] = arcPt(a, R_BANK);
      el('polygon', { points: '0,0 -6,-12 6,-12', fill: '#fff', transform: `translate(${x} ${y}) rotate(${a})` }, bank);
      return;
    }
    const [x1, y1] = arcPt(a, R_BANK), [x2, y2] = arcPt(a, R_BANK + len);
    el('line', { x1, y1, x2, y2, stroke: '#fff', 'stroke-width': 3 }, bank);
  });
  el('polygon', { points: `${C.x},${C.y - R_BANK} ${C.x - 11},${C.y - R_BANK - 18} ${C.x + 11},${C.y - R_BANK - 18}`, fill: '#fff' }, bank);
  // roll pointer + slip/skid
  const roll = el('g', {}, svg);
  el('polygon', { points: `${C.x},${C.y - R_BANK + 2} ${C.x - 11},${C.y - R_BANK + 20} ${C.x + 11},${C.y - R_BANK + 20}`, fill: '#fff' }, roll);
  const slip = el('rect', { x: C.x - 13, y: C.y - R_BANK + 23, width: 26, height: 7, fill: '#fff' }, roll);

  // flight director (single cue, magenta) and aircraft symbol (yellow)
  const fdCue = el('path', {
    d: `M${C.x} ${C.y} L${C.x - 120} ${C.y + 32} L${C.x - 120} ${C.y + 22} Z M${C.x} ${C.y} L${C.x + 120} ${C.y + 32} L${C.x + 120} ${C.y + 22} Z`,
    fill: '#ff00ff', stroke: '#000', 'stroke-width': 1,
  }, svg);
  el('path', {
    d: `M${C.x} ${C.y} L${C.x - 112} ${C.y + 32} L${C.x - 72} ${C.y + 32} L${C.x} ${C.y + 13} L${C.x + 72} ${C.y + 32} L${C.x + 112} ${C.y + 32} Z`,
    fill: '#ffd500', stroke: '#000', 'stroke-width': 1.5,
  }, svg);
  el('rect', { x: C.x - 205, y: C.y - 4, width: 42, height: 9, fill: '#ffd500', stroke: '#000', 'stroke-width': 1.5 }, svg);
  el('rect', { x: C.x + 163, y: C.y - 4, width: 42, height: 9, fill: '#ffd500', stroke: '#000', 'stroke-width': 1.5 }, svg);

  // ================= AIRSPEED =================
  const SPD = { x: 150, y: 110, w: 98, h: 350 };
  el('rect', { x: SPD.x, y: SPD.y, width: SPD.w, height: SPD.h, fill: 'rgba(40,40,40,0.55)' }, svg);
  const spdClipped = el('g', { 'clip-path': clip('spdClip', SPD.x, SPD.y, SPD.w, SPD.h) }, svg);
  const spdScale = el('g', {}, spdClipped);
  for (let v = 20; v <= 300; v += 5) {
    const y = C.y - v * SPD_K;
    el('line', { x1: SPD.x + SPD.w - (v % 10 ? 10 : 18), y1: y, x2: SPD.x + SPD.w, y2: y, stroke: '#fff', 'stroke-width': 2 }, spdScale);
    if (v % 10 === 0) text(spdScale, SPD.x + SPD.w - 24, y + 8, String(v), { fill: '#fff', 'font-size': 24, 'text-anchor': 'end', 'font-weight': 600 });
  }
  const bands = el('g', {}, spdScale);
  const bandRed = el('rect', { x: SPD.x + SPD.w - 8, width: 8, fill: '#ff0000' }, bands);
  const bandWhite = el('rect', { x: SPD.x + SPD.w - 8, width: 4, fill: '#fff' }, bands);
  const bandGreen = el('rect', { x: SPD.x + SPD.w - 4, width: 4, fill: '#00ff00' }, bands);
  const bandYellow = el('rect', { x: SPD.x + SPD.w - 8, width: 8, fill: '#ffff00' }, bands);
  const bandVne = el('rect', { x: SPD.x + SPD.w - 8, width: 8, fill: '#ff0000' }, bands);
  const vBugs = vspeeds.map((vs) => {
    const g = el('g', {}, spdScale);
    el('line', { x1: SPD.x + SPD.w - 12, y1: 0, x2: SPD.x + SPD.w, y2: 0, stroke: '#00ffff', 'stroke-width': 3 }, g);
    text(g, SPD.x + SPD.w - 22, 7, vs.k, { fill: '#00ffff', 'font-size': 18, 'text-anchor': 'end' });
    return g;
  });
  const spdBug = el('path', { d: `M${SPD.x + SPD.w} -10 L${SPD.x + SPD.w - 12} -10 L${SPD.x + SPD.w - 12} 10 L${SPD.x + SPD.w} 10 L${SPD.x + SPD.w - 6} 0 Z`, fill: '#00ffff' }, spdScale);
  const vList = el('g', {}, svg);
  const vListRows = vspeeds.map((vs, i) => {
    const y = SPD.y + SPD.h - 88 + i * 22;
    const n = text(vList, SPD.x + SPD.w - 22, y, String(vs.v), { fill: '#00ffff', 'font-size': 19, 'text-anchor': 'end' });
    text(vList, SPD.x + SPD.w - 6, y, vs.k, { fill: '#00ffff', 'font-size': 19, 'text-anchor': 'end' });
    return n;
  });
  const spdTrend = el('line', { x1: SPD.x + SPD.w - 3, x2: SPD.x + SPD.w - 3, y1: C.y, y2: C.y, stroke: '#ff00ff', 'stroke-width': 4 }, svg);
  // readout box with rolling ones digit
  el('path', { d: `M${SPD.x} ${C.y - 24} L${SPD.x + 80} ${C.y - 24} L${SPD.x + 80} ${C.y - 11} L${SPD.x + 94} ${C.y} L${SPD.x + 80} ${C.y + 11} L${SPD.x + 80} ${C.y + 24} L${SPD.x} ${C.y + 24} Z`, fill: '#000', stroke: '#fff', 'stroke-width': 2 }, svg);
  const spdHi = text(svg, SPD.x + 58, C.y + 12, '', { fill: '#fff', 'font-size': 34, 'text-anchor': 'end', 'font-weight': 600 });
  const spdRollG = el('g', { 'clip-path': clip('spdRoll', SPD.x + 58, C.y - 23, 22, 46) }, svg);
  const spdRoll = [-2, -1, 0, 1, 2].map(() => text(spdRollG, SPD.x + 69, 0, '', { fill: '#fff', 'font-size': 34, 'text-anchor': 'middle', 'font-weight': 600 }));
  const spdDash = text(svg, SPD.x + 44, C.y + 12, '---', { fill: '#fff', 'font-size': 30, 'text-anchor': 'middle', 'font-weight': 600 });
  // selected airspeed (FLC)
  const selSpd = el('g', {}, svg);
  el('rect', { x: SPD.x, y: SPD.y - 28, width: SPD.w, height: 26, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, selSpd);
  const selSpdT = text(selSpd, SPD.x + SPD.w - 6, SPD.y - 8, '', { fill: '#00ffff', 'font-size': 21, 'text-anchor': 'end' });
  // TAS
  el('rect', { x: SPD.x, y: SPD.y + SPD.h + 1, width: SPD.w, height: 28, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, svg);
  text(svg, SPD.x + 6, SPD.y + SPD.h + 21, 'TAS', { fill: '#fff', 'font-size': 15 });
  const tasT = text(svg, SPD.x + SPD.w - 6, SPD.y + SPD.h + 23, '', { fill: '#fff', 'font-size': 21, 'text-anchor': 'end' });

  // ================= ALTIMETER =================
  const ALT = { x: 702, y: 114, w: 98, h: 344 };
  el('rect', { x: ALT.x, y: ALT.y, width: ALT.w, height: ALT.h, fill: 'rgba(40,40,40,0.55)' }, svg);
  const altClipped = el('g', { 'clip-path': clip('altClip', ALT.x, ALT.y, ALT.w, ALT.h) }, svg);
  const altTicks = el('g', {}, altClipped);
  for (let k = -8; k <= 8; k++) {
    for (let m = 0; m < 100; m += 20) {
      const y = C.y - (k * 100 + m) * ALT_K;
      el('line', { x1: ALT.x, y1: y, x2: ALT.x + (m === 0 ? 18 : 10), y2: y, stroke: '#fff', 'stroke-width': 2 }, altTicks);
    }
  }
  const altLabels = [];
  for (let k = -4; k <= 4; k++) altLabels.push(text(altTicks, ALT.x + ALT.w - 6, C.y - k * 100 * ALT_K + 8, '', { fill: '#fff', 'font-size': 23, 'text-anchor': 'end', 'font-weight': 600 }));
  const altBugOnTape = el('path', { d: `M${ALT.x} -12 L${ALT.x + 12} -12 L${ALT.x + 12} 12 L${ALT.x} 12 L${ALT.x + 6} 0 Z`, fill: '#00ffff' }, svg);
  const altTrend = el('line', { x1: ALT.x + 3, x2: ALT.x + 3, y1: C.y, y2: C.y, stroke: '#ff00ff', 'stroke-width': 4 }, svg);
  el('path', { d: `M${ALT.x - 14} ${C.y} L${ALT.x} ${C.y - 11} L${ALT.x} ${C.y - 24} L${ALT.x + ALT.w} ${C.y - 24} L${ALT.x + ALT.w} ${C.y + 24} L${ALT.x} ${C.y + 24} L${ALT.x} ${C.y + 11} Z`, fill: '#000', stroke: '#fff', 'stroke-width': 2 }, svg);
  const altHi = text(svg, ALT.x + 62, C.y + 12, '', { fill: '#fff', 'font-size': 34, 'text-anchor': 'end', 'font-weight': 600 });
  const altRollG = el('g', { 'clip-path': clip('altRoll', ALT.x + 62, C.y - 23, 36, 46) }, svg);
  const altRoll = [-2, -1, 0, 1, 2].map(() => text(altRollG, ALT.x + 80, 0, '', { fill: '#fff', 'font-size': 24, 'text-anchor': 'middle', 'font-weight': 600 }));
  // selected altitude
  el('rect', { x: ALT.x, y: ALT.y - 30, width: ALT.w, height: 28, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, svg);
  el('path', { d: `M${ALT.x + 6} ${ALT.y - 25} L${ALT.x + 16} ${ALT.y - 25} L${ALT.x + 16} ${ALT.y - 7} L${ALT.x + 6} ${ALT.y - 7} L${ALT.x + 11} ${ALT.y - 16} Z`, fill: '#00ffff' }, svg);
  const selAltT = text(svg, ALT.x + ALT.w - 6, ALT.y - 8, '----', { fill: '#00ffff', 'font-size': 22, 'text-anchor': 'end' });
  // barometric setting
  el('rect', { x: ALT.x, y: ALT.y + ALT.h + 2, width: ALT.w, height: 28, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, svg);
  const baroT = text(svg, ALT.x + 66, ALT.y + ALT.h + 24, '', { fill: '#00ffff', 'font-size': 22, 'text-anchor': 'end' });
  const baroU = text(svg, ALT.x + 68, ALT.y + ALT.h + 24, 'IN', { fill: '#00ffff', 'font-size': 14 });

  // ================= VSI =================
  const VSI = { x: 806, w: 52 };
  el('path', { d: `M${VSI.x} ${C.y - 160} L${VSI.x + VSI.w} ${C.y - 160} L${VSI.x + VSI.w} ${C.y + 160} L${VSI.x} ${C.y + 160} Z`, fill: 'rgba(40,40,40,0.55)' }, svg);
  [-2000, -1500, -1000, -500, 500, 1000, 1500, 2000].forEach((v) => {
    const y = C.y - v * VSI_K;
    const major = Math.abs(v) % 1000 === 0;
    el('line', { x1: VSI.x, y1: y, x2: VSI.x + (major ? 14 : 8), y2: y, stroke: '#fff', 'stroke-width': 2 }, svg);
    if (major) text(svg, VSI.x + 20, y + 7, String(Math.abs(v) / 1000), { fill: '#fff', 'font-size': 19 });
  });
  el('line', { x1: VSI.x, y1: C.y, x2: VSI.x + 18, y2: C.y, stroke: '#fff', 'stroke-width': 2 }, svg);
  const vsBug = el('path', { d: `M${VSI.x} -9 L${VSI.x + 10} -9 L${VSI.x + 10} 9 L${VSI.x} 9 L${VSI.x + 5} 0 Z`, fill: '#00ffff' }, svg);
  const vsPtr = el('g', {}, svg);
  el('path', { d: `M${VSI.x + 2} 0 L${VSI.x + 14} -13 L${VSI.x + 70} -13 L${VSI.x + 70} 13 L${VSI.x + 14} 13 Z`, fill: '#000', stroke: '#fff', 'stroke-width': 2 }, vsPtr);
  const vsPtrT = text(vsPtr, VSI.x + 66, 7, '', { fill: '#fff', 'font-size': 18, 'text-anchor': 'end' });
  const selVs = el('g', {}, svg);
  el('rect', { x: VSI.x, y: C.y - 192, width: 70, height: 26, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, selVs);
  const selVsT = text(selVs, VSI.x + 64, C.y - 172, '', { fill: '#00ffff', 'font-size': 19, 'text-anchor': 'end' });

  // ================= GLIDESLOPE =================
  const gsG = el('g', {}, svg);
  text(gsG, 684, C.y - 104, 'G', { fill: '#00ff00', 'font-size': 17, 'text-anchor': 'middle' });
  [-80, -40, 40, 80].forEach((dy) => el('circle', { cx: 684, cy: C.y + dy, r: 5, fill: 'none', stroke: '#fff', 'stroke-width': 2 }, gsG));
  el('line', { x1: 674, y1: C.y, x2: 694, y2: C.y, stroke: '#fff', 'stroke-width': 2 }, gsG);
  const gsDiamond = el('path', { d: 'M684 -9 L693 0 L684 9 L675 0 Z', fill: '#00ff00' }, gsG);

  // ================= HSI =================
  const hsi = el('g', {}, svg);
  el('circle', { cx: H.x, cy: H.y, r: H.r, fill: 'rgba(40,40,40,0.6)' }, hsi);
  // turn rate indicator
  const TR = H.r + 10;
  const trPt = (a) => [H.x + TR * Math.sin(a * Math.PI / 180), H.y - TR * Math.cos(a * Math.PI / 180)];
  { const [x1, y1] = trPt(-24), [x2, y2] = trPt(24);
    el('path', { d: `M${x1} ${y1} A${TR} ${TR} 0 0 1 ${x2} ${y2}`, stroke: '#fff', 'stroke-width': 2, fill: 'none' }, hsi); }
  [-18, -9, 9, 18].forEach((a) => {
    const [x1, y1] = trPt(a), [x2, y2] = [H.x + (TR + 9) * Math.sin(a * Math.PI / 180), H.y - (TR + 9) * Math.cos(a * Math.PI / 180)];
    el('line', { x1, y1, x2, y2, stroke: '#fff', 'stroke-width': 3 }, hsi);
  });
  const turnTrend = el('path', { d: '', stroke: '#ff00ff', 'stroke-width': 5, fill: 'none' }, hsi);
  // fixed 45° index marks
  [45, 90, 135, 180, 225, 270, 315].forEach((a) => {
    const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180);
    el('line', { x1: H.x + (H.r + 4) * s, y1: H.y - (H.r + 4) * c, x2: H.x + (H.r + 14) * s, y2: H.y - (H.r + 14) * c, stroke: '#fff', 'stroke-width': 3 }, hsi);
  });
  // rotating compass card
  const card = el('g', {}, hsi);
  for (let d = 0; d < 360; d += 5) {
    const len = d % 10 === 0 ? 15 : 9;
    el('line', { x1: H.x, y1: H.y - H.r, x2: H.x, y2: H.y - H.r + len, stroke: '#fff', 'stroke-width': 2, transform: `rotate(${d} ${H.x} ${H.y})` }, card);
    if (d % 30 === 0) {
      const lab = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] || String(d / 10);
      text(card, H.x, H.y - H.r + 36, lab, { fill: '#fff', 'font-size': d % 90 === 0 ? 24 : 21, 'text-anchor': 'middle', 'font-weight': 600, transform: `rotate(${d} ${H.x} ${H.y})` });
    }
  }
  const brg1 = el('g', {}, card);
  el('path', { d: `M${H.x} ${H.y - H.r + 16} L${H.x - 8} ${H.y - H.r + 30} M${H.x} ${H.y - H.r + 16} L${H.x + 8} ${H.y - H.r + 30} M${H.x} ${H.y - H.r + 16} L${H.x} ${H.y + H.r - 16}`, stroke: '#00ffff', 'stroke-width': 2.5, fill: 'none' }, brg1);
  const brg2 = el('g', {}, card);
  el('path', { d: `M${H.x - 4} ${H.y - H.r + 22} L${H.x - 4} ${H.y + H.r - 16} M${H.x + 4} ${H.y - H.r + 22} L${H.x + 4} ${H.y + H.r - 16} M${H.x} ${H.y - H.r + 14} L${H.x - 10} ${H.y - H.r + 28} M${H.x} ${H.y - H.r + 14} L${H.x + 10} ${H.y - H.r + 28}`, stroke: '#00ffff', 'stroke-width': 2.5, fill: 'none' }, brg2);
  const hdgBug = el('path', {
    d: `M${H.x - 10} ${H.y - H.r - 3} L${H.x - 10} ${H.y - H.r + 9} L${H.x - 4} ${H.y - H.r + 9} L${H.x} ${H.y - H.r + 3} L${H.x + 4} ${H.y - H.r + 9} L${H.x + 10} ${H.y - H.r + 9} L${H.x + 10} ${H.y - H.r - 3} Z`,
    fill: '#00ffff',
  }, card);
  const crsG = el('g', {}, card);
  const crsHead = el('path', { d: `M${H.x} ${H.y - H.r + 16} L${H.x - 11} ${H.y - H.r + 38} L${H.x - 3} ${H.y - H.r + 38} L${H.x - 3} ${H.y - 54} L${H.x + 3} ${H.y - 54} L${H.x + 3} ${H.y - H.r + 38} L${H.x + 11} ${H.y - H.r + 38} Z` }, crsG);
  const crsTail = el('rect', { x: H.x - 3, y: H.y + 54, width: 6, height: H.r - 70 }, crsG);
  [-64, -32, 32, 64].forEach((dx) => el('circle', { cx: H.x + dx, cy: H.y, r: 5.5, fill: 'none', stroke: '#fff', 'stroke-width': 2 }, crsG));
  const devBar = el('rect', { x: H.x - 3, y: H.y - 50, width: 6, height: 100 }, crsG);
  const toFrom = el('path', { d: `M${H.x} ${H.y - 42} L${H.x - 10} ${H.y - 26} L${H.x + 10} ${H.y - 26} Z` }, crsG);
  // lubber line / current heading box
  el('path', { d: `M${H.x - 36} ${H.y - H.r - 54} L${H.x + 36} ${H.y - H.r - 54} L${H.x + 36} ${H.y - H.r - 22} L${H.x + 8} ${H.y - H.r - 22} L${H.x} ${H.y - H.r - 12} L${H.x - 8} ${H.y - H.r - 22} L${H.x - 36} ${H.y - H.r - 22} Z`, fill: '#000', stroke: '#fff', 'stroke-width': 2 }, hsi);
  const hdgT = text(hsi, H.x, H.y - H.r - 29, '', { fill: '#fff', 'font-size': 25, 'text-anchor': 'middle', 'font-weight': 600 });
  // aircraft symbol
  el('path', { d: `M${H.x} ${H.y - 24} L${H.x + 3} ${H.y - 20} L${H.x + 3} ${H.y - 6} L${H.x + 22} ${H.y + 4} L${H.x + 22} ${H.y + 8} L${H.x + 3} ${H.y + 4} L${H.x + 3} ${H.y + 16} L${H.x + 9} ${H.y + 21} L${H.x + 9} ${H.y + 24} L${H.x} ${H.y + 21} L${H.x - 9} ${H.y + 24} L${H.x - 9} ${H.y + 21} L${H.x - 3} ${H.y + 16} L${H.x - 3} ${H.y + 4} L${H.x - 22} ${H.y + 8} L${H.x - 22} ${H.y + 4} L${H.x - 3} ${H.y - 6} L${H.x - 3} ${H.y - 20} Z`, fill: '#fff' }, hsi);
  const navSrcT = text(hsi, H.x - 58, H.y - 26, 'GPS', { fill: '#ff00ff', 'font-size': 19, 'text-anchor': 'middle' });
  const gpsPhaseT = text(hsi, H.x + 58, H.y - 26, '', { fill: '#ff00ff', 'font-size': 17, 'text-anchor': 'middle' });
  // HDG / CRS readouts
  text(hsi, H.x - 156, H.y - H.r - 32, 'HDG', { fill: '#fff', 'font-size': 16 });
  const selHdgT = text(hsi, H.x - 118, H.y - H.r - 32, '', { fill: '#00ffff', 'font-size': 21 });
  text(hsi, H.x + 64, H.y - H.r - 32, 'CRS', { fill: '#fff', 'font-size': 16 });
  const crsT = text(hsi, H.x + 100, H.y - H.r - 32, '', { fill: '#00ff00', 'font-size': 21 });

  // ================= option windows (wind / DME / bearing info) =================
  const windG = el('g', {}, svg);
  el('rect', { x: 164, y: 610, width: 118, height: 60, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, windG);
  const windArrow = el('path', { d: 'M0 -18 L0 18 M0 18 L-7 8 M0 18 L7 8', stroke: '#fff', 'stroke-width': 3, fill: 'none' }, windG);
  const windT1 = text(windG, 236, 634, '', { fill: '#fff', 'font-size': 18, 'text-anchor': 'middle' });
  const windT2 = text(windG, 236, 658, '', { fill: '#fff', 'font-size': 18, 'text-anchor': 'middle' });
  const dmeG = el('g', {}, svg);
  el('rect', { x: 164, y: 520, width: 118, height: 82, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, dmeG);
  text(dmeG, 172, 540, 'DME', { fill: '#fff', 'font-size': 16 });
  text(dmeG, 172, 560, 'NAV1', { fill: '#00ff00', 'font-size': 16 });
  const dmeFreq = text(dmeG, 274, 560, '', { fill: '#00ff00', 'font-size': 16, 'text-anchor': 'end' });
  const dmeDist = text(dmeG, 274, 590, '', { fill: '#fff', 'font-size': 22, 'text-anchor': 'end' });
  const brgInfo = el('g', {}, svg);
  el('rect', { x: 606, y: 640, width: 100, height: 56, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, brgInfo);
  const brgInfoT1 = text(brgInfo, 614, 662, '', { fill: '#00ffff', 'font-size': 16 });
  const brgInfoT2 = text(brgInfo, 614, 686, '', { fill: '#fff', 'font-size': 18 });

  // ================= annunciation (CAS) window =================
  const casG = el('g', {}, svg);
  const casRows = [0, 1, 2, 3].map((i) => {
    const bg = el('rect', { x: 870, y: 388 + i * 22, width: 148, height: 22, fill: 'none' }, casG);
    const t = text(casG, 874, 405 + i * 22, '', { 'font-size': 17, fill: '#ff0000' });
    return { bg, t };
  });

  // ================= inset nav window (flight plan) =================
  const fplG = el('g', {}, svg);
  el('rect', { x: 716, y: 488, width: 302, height: 218, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 2, rx: 3 }, fplG);
  el('rect', { x: 718, y: 490, width: 298, height: 24, fill: '#1f3b56' }, fplG);
  text(fplG, 867, 508, 'Flight Plan', { fill: '#00ffff', 'font-size': 17, 'text-anchor': 'middle' });
  const fplRoute = text(fplG, 867, 536, '', { fill: '#00ffff', 'font-size': 19, 'text-anchor': 'middle' });
  text(fplG, 890, 560, 'DTK', { fill: '#fff', 'font-size': 14, 'text-anchor': 'middle' });
  text(fplG, 972, 560, 'DIS', { fill: '#fff', 'font-size': 14, 'text-anchor': 'middle' });
  const fplRows = [0, 1, 2].map((i) => ({
    id: text(fplG, 730, 590 + i * 34, '', { fill: '#fff', 'font-size': 20 }),
    dtk: text(fplG, 910, 590 + i * 34, '', { fill: '#fff', 'font-size': 20, 'text-anchor': 'end' }),
    dis: text(fplG, 1008, 590 + i * 34, '', { fill: '#fff', 'font-size': 20, 'text-anchor': 'end' }),
  }));
  const fplActive = el('path', { d: 'M722 586 L716 586', stroke: '#ff00ff', 'stroke-width': 3, fill: 'none' }, fplG);

  // ================= AFCS status bar =================
  const afcs = el('g', {}, svg);
  el('rect', { x: 254, y: 58, width: 516, height: 28, fill: '#000', stroke: '#8c8c8c', 'stroke-width': 1 }, afcs);
  el('line', { x1: 426, y1: 58, x2: 426, y2: 86, stroke: '#8c8c8c' }, afcs);
  el('line', { x1: 598, y1: 58, x2: 598, y2: 86, stroke: '#8c8c8c' }, afcs);
  const afLatA = text(afcs, 300, 80, '', { fill: '#00ff00', 'font-size': 21, 'text-anchor': 'middle' });
  const afLatB = text(afcs, 380, 80, '', { fill: '#fff', 'font-size': 21, 'text-anchor': 'middle' });
  const afAp = text(afcs, 512, 80, '', { fill: '#00ff00', 'font-size': 21, 'text-anchor': 'middle' });
  const afVerA = text(afcs, 630, 80, '', { fill: '#00ff00', 'font-size': 21, 'text-anchor': 'middle' });
  const afVerRef = text(afcs, 700, 80, '', { fill: '#00ff00', 'font-size': 19, 'text-anchor': 'middle' });
  const afVerB = text(afcs, 752, 80, '', { fill: '#fff', 'font-size': 19, 'text-anchor': 'middle' });

  // ================= bottom info =================
  text(svg, 12, 732, 'OAT', { fill: '#fff', 'font-size': 17 });
  const oatT = text(svg, 52, 732, '', { fill: '#fff', 'font-size': 20 });
  text(svg, 736, 732, 'XPDR', { fill: '#fff', 'font-size': 17 });
  const xpdrCodeT = text(svg, 784, 732, '', { fill: '#00ff00', 'font-size': 21 });
  const xpdrModeT = text(svg, 836, 732, '', { fill: '#00ff00', 'font-size': 19 });
  text(svg, 894, 732, 'UTC', { fill: '#fff', 'font-size': 17 });
  const utcT = text(svg, 932, 732, '', { fill: '#fff', 'font-size': 20 });

  // ================= failure red-X (no data) =================
  const redX = el('g', {}, svg);
  const X = (x, y, w, h) => el('path', { d: `M${x} ${y} L${x + w} ${y + h} M${x + w} ${y} L${x} ${y + h}`, stroke: '#ff0000', 'stroke-width': 5 }, redX);
  X(SPD.x, SPD.y, SPD.w, SPD.h);
  X(ALT.x, ALT.y, ALT.w, ALT.h);
  X(C.x - 170, C.y - 170, 340, 300);
  X(H.x - H.r, H.y - H.r, 2 * H.r, 2 * H.r);
  text(redX, C.x, C.y - 190, 'NO SIM DATA', { fill: '#ff0000', 'font-size': 22, 'text-anchor': 'middle', 'font-weight': 700 });

  // ================= update =================
  const trend = { ias: 0, lastIas: null, t: 0 };
  let xpdrEntry = null; // digits being typed via XPDR > Code softkeys
  let prevApAlt = false, prevAltArm = false, altHoldRef = 0;

  function rollColumn(nodes, value, step, rowH, fmt) {
    const base = Math.floor(value / step) * step;
    const frac = (value - base) / step;
    nodes.forEach((n, i) => {
      const k = i - 2;
      const v = base + k * step;
      setText(n, fmt(v));
      n.setAttribute('y', (C.y + 12 - (k - frac) * rowH).toFixed(1));
    });
  }

  function update(s, dt, st) {
    const ok = st.sim;
    show(redX, !ok);

    // --- attitude ---
    const pitch = num(s.pitch), bankA = num(s.bank);
    const att = `translate(${C.x} ${C.y}) rotate(${(-bankA).toFixed(2)}) translate(0 ${(pitch * PX_DEG).toFixed(1)})`;
    setAttr(horizon, 'transform', att);
    setAttr(ladder, 'transform', att);
    setAttr(roll, 'transform', `rotate(${(-bankA).toFixed(2)} ${C.x} ${C.y})`);
    setAttr(slip, 'transform', `translate(${(clamp(num(s.ball), -1, 1) * -26).toFixed(1)} 0)`);
    const fdOn = !!s.fd && ok;
    show(fdCue, fdOn);
    if (fdOn) {
      const dp = clamp(num(s.fdPitch) - pitch, -20, 20), db = num(s.fdBank) - bankA;
      setAttr(fdCue, 'transform', `rotate(${db.toFixed(2)} ${C.x} ${C.y}) translate(0 ${(-dp * PX_DEG).toFixed(1)})`);
    }

    // --- airspeed ---
    const ias = Math.max(0, num(s.ias));
    const tasIas = Math.max(20, ias);
    setAttr(spdScale, 'transform', `translate(0 ${(tasIas * SPD_K).toFixed(1)})`);
    if (trend.lastIas != null && dt > 0) {
      const a = (ias - trend.lastIas) / dt;
      trend.ias += (a - trend.ias) * Math.min(1, dt / 1.2);
    }
    trend.lastIas = ias;
    const tr = clamp(trend.ias * 6, -60, 60);
    setAttr(spdTrend, 'y2', (C.y - (Math.abs(tr) > 1 && ias >= 20 ? tr * SPD_K : 0)).toFixed(1));
    const vs0 = num(s.vs0) > 10 ? s.vs0 : 40, vs1 = num(s.vs1) > 10 ? s.vs1 : 48;
    const vno = num(s.vc) > 40 ? s.vc : 129, vne = num(s.vne) > vno ? s.vne : 163;
    const vfe = Math.round(vs0 * 2.1);
    const band = (r, lo, hi) => { r.setAttribute('y', C.y - hi * SPD_K); r.setAttribute('height', Math.max(0, (hi - lo) * SPD_K)); };
    band(bandRed, 20, vs0); band(bandWhite, vs0, vfe); band(bandGreen, vs1, vno); band(bandYellow, vno, vne); band(bandVne, vne, 300);
    const lowSpeed = ias < 20;
    show(spdDash, lowSpeed);
    show(spdHi, !lowSpeed);
    show(spdRollG, !lowSpeed);
    if (!lowSpeed) {
      setText(spdHi, String(Math.floor(ias / 10)));
      rollColumn(spdRoll, ias, 1, 34, (v) => String(((v % 10) + 10) % 10));
    }
    vspeeds.forEach((vs, i) => {
      show(vBugs[i], vs.on && !lowSpeed);
      if (!lowSpeed) setAttr(vBugs[i], 'transform', `translate(0 ${C.y - vs.v * SPD_K})`);
      show(vListRows[i], vs.on);
    });
    show(vList, lowSpeed);
    show(selSpd, !!s.apFlc);
    show(spdBug, !!s.apFlc);
    if (s.apFlc) {
      setText(selSpdT, `${Math.round(num(s.spdBug))}KT`);
      setAttr(spdBug, 'transform', `translate(0 ${C.y - num(s.spdBug) * SPD_K})`);
    }
    setText(tasT, `${Math.round(num(s.tas))}KT`);

    // --- altitude ---
    const alt = num(s.alt);
    const altMod = ((alt % 100) + 100) % 100;
    setAttr(altTicks, 'transform', `translate(0 ${(altMod * ALT_K).toFixed(1)})`);
    const base = alt - altMod;
    altLabels.forEach((n, i) => {
      const v = Math.round(base + (i - 4) * 100);
      setText(n, String(v));
    });
    const altTr = clamp(num(s.vs) / 10, -300, 300);
    setAttr(altTrend, 'y2', (C.y - (Math.abs(altTr) > 10 ? altTr * ALT_K : 0)).toFixed(1));
    const neg = alt < 0;
    const hi = Math.floor(Math.abs(alt) / 100);
    setText(altHi, (neg ? '-' : '') + (hi === 0 && !neg ? '' : String(hi)));
    rollColumn(altRoll, Math.abs(alt), 20, 24, (v) => String(((Math.round(v) % 100) + 100) % 100).padStart(2, '0'));
    const altBug = num(s.altBug);
    setText(selAltT, s.altBug != null ? String(Math.round(altBug)) : '----');
    setAttr(altBugOnTape, 'transform', `translate(0 ${clamp(C.y - (altBug - alt) * ALT_K, ALT.y, ALT.y + ALT.h).toFixed(1)})`);
    if (opts.baroHpa) {
      setText(baroT, String(Math.round(num(s.baro, 29.92) * 33.8639)));
      setText(baroU, 'HPA');
    } else {
      setText(baroT, num(s.baro, 29.92).toFixed(2));
      setText(baroU, 'IN');
    }

    // --- VSI ---
    const vs = num(s.vs);
    setAttr(vsPtr, 'transform', `translate(0 ${(C.y - clamp(vs, -2100, 2100) * VSI_K).toFixed(1)})`);
    setText(vsPtrT, Math.abs(vs) >= 100 ? String(Math.round(vs / 50) * 50) : '');
    show(vsBug, !!s.apVs);
    show(selVs, !!s.apVs);
    if (s.apVs) {
      setAttr(vsBug, 'transform', `translate(0 ${(C.y - clamp(num(s.vsBug), -2100, 2100) * VSI_K).toFixed(1)})`);
      setText(selVsT, String(Math.round(num(s.vsBug))));
    }

    // --- nav source ---
    const gps = !!s.gpsDrivesNav1;
    const navColor = gps ? '#ff00ff' : '#00ff00';
    const loc = !gps && !!s.nav1Loc;
    setText(navSrcT, gps ? 'GPS' : loc ? 'LOC1' : 'VOR1');
    setAttr(navSrcT, 'fill', navColor);
    setText(gpsPhaseT, gps && s.wpNext ? 'ENR' : '');
    show(gsG, !gps && !!s.nav1Gs);
    if (!gps && s.nav1Gs) setAttr(gsDiamond, 'transform', `translate(0 ${(C.y - clamp(num(s.gsi1) / 127, -1, 1) * 80).toFixed(1)})`);

    // --- HSI ---
    const hdg = num(s.hdg);
    setAttr(card, 'transform', `rotate(${(-hdg).toFixed(2)} ${H.x} ${H.y})`);
    setText(hdgT, `${pad3(hdg)}°`);
    setAttr(hdgBug, 'transform', `rotate(${num(s.hdgBug).toFixed(1)} ${H.x} ${H.y})`);
    setText(selHdgT, `${pad3(num(s.hdgBug))}°`);
    const course = gps ? num(s.wpDtk) : num(s.obs1);
    setAttr(crsG, 'transform', `rotate(${course.toFixed(1)} ${H.x} ${H.y})`);
    [crsHead, crsTail, devBar, toFrom].forEach((n) => setAttr(n, 'fill', navColor));
    setText(crsT, `${pad3(course)}°`);
    setAttr(crsT, 'fill', navColor);
    let dev, valid;
    if (gps) {
      valid = !!s.wpNext;
      dev = clamp(-num(s.xtk) / 2, -1.2, 1.2) * 64; // en-route full scale 2.0 NM
    } else {
      valid = !!s.nav1Valid;
      dev = clamp(num(s.cdi1) / 127, -1.2, 1.2) * 64;
    }
    show(devBar, valid);
    setAttr(devBar, 'x', (H.x - 3 + dev).toFixed(1));
    const tfv = gps ? 1 : num(s.toFrom1);
    show(toFrom, valid && tfv !== 0);
    setAttr(toFrom, 'transform', tfv === 2 ? `rotate(180 ${H.x} ${H.y})` : '');
    const turn = clamp(num(s.turnRate) * 6, -24, 24);
    if (Math.abs(turn) > 0.5) {
      const [x1, y1] = trPt(0), [x2, y2] = trPt(turn);
      setAttr(turnTrend, 'd', `M${x1.toFixed(1)} ${y1.toFixed(1)} A${TR} ${TR} 0 0 ${turn > 0 ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    } else setAttr(turnTrend, 'd', '');

    // bearing pointers
    const brgFor = (src) => {
      if (src === 1 && s.nav1Valid) return { b: norm360(num(s.radial1) + 180), l: 'NAV1', d: '' };
      if (src === 2 && s.nav2Valid) return { b: norm360(num(s.radial2) + 180), l: 'NAV2', d: '' };
      if (src === 3 && s.wpNext) return { b: num(s.wpBrg), l: 'GPS', d: s.wpNext };
      return null;
    };
    const b1 = brgFor(opts.brg1), b2 = brgFor(opts.brg2);
    show(brg1, !!b1); if (b1) setAttr(brg1, 'transform', `rotate(${b1.b.toFixed(1)} ${H.x} ${H.y})`);
    show(brg2, !!b2); if (b2) setAttr(brg2, 'transform', `rotate(${b2.b.toFixed(1)} ${H.x} ${H.y})`);
    show(brgInfo, !!(opts.brg1 || opts.brg2));
    const bi = b1 || b2;
    setText(brgInfoT1, opts.brg1 || opts.brg2 ? `BRG${b1 ? 1 : 2} ${bi ? bi.l : '----'}` : '');
    setText(brgInfoT2, bi ? `${pad3(bi.b)}° ${bi.d}` : 'NO DATA');

    // wind / DME
    show(windG, opts.wind > 0);
    if (opts.wind > 0) {
      const rel = norm360(num(s.windDir) + 180 - hdg); // direction the wind blows toward, relative to nose
      const spd = Math.round(num(s.windSpd));
      setAttr(windArrow, 'transform', `translate(190 640) rotate(${rel.toFixed(0)})`);
      if (opts.wind === 1) {
        const r = (num(s.windDir) - hdg) * Math.PI / 180;
        setText(windT1, `${Math.abs(Math.round(spd * Math.cos(r)))}${Math.cos(r) >= 0 ? '↓' : '↑'}`);
        setText(windT2, `${Math.abs(Math.round(spd * Math.sin(r)))}${Math.sin(r) >= 0 ? '←' : '→'}`);
      } else {
        setText(windT1, opts.wind === 3 ? `${pad3(num(s.windDir))}°` : `${spd}KT`);
        setText(windT2, opts.wind === 3 ? `${spd}KT` : '');
      }
    }
    show(dmeG, opts.dme);
    if (opts.dme) {
      setText(dmeFreq, num(s.nav1) > 100 ? s.nav1.toFixed(2) : '');
      setText(dmeDist, num(s.dme1) > 0 ? `${s.dme1.toFixed(1)}NM` : '---.-NM');
    }

    // --- CAS annunciations ---
    const cas = App.annunciations();
    casRows.forEach((row, i) => {
      const a = cas[i];
      if (!a) { setText(row.t, ''); setAttr(row.bg, 'fill', 'none'); return; }
      const color = a.level === 'warn' ? '#ff0000' : a.level === 'caution' ? '#ffcc00' : '#fff';
      const flash = !a.ack && (Math.floor(performance.now() / 500) % 2 === 0);
      setText(row.t, a.text);
      setAttr(row.t, 'fill', flash ? '#000' : color);
      setAttr(row.bg, 'fill', flash ? color : 'none');
    });

    // --- flight plan inset ---
    const hasLeg = !!(s.wpNext && s.wpNext.length);
    setText(fplRoute, hasLeg ? `${s.wpPrev || '____'} / ${s.wpNext}` : '_____ / _____');
    const rows = hasLeg ? [
      { id: s.wpPrev || '', dtk: '', dis: '' },
      { id: s.wpNext, dtk: `${pad3(num(s.wpDtk))}°`, dis: `${num(s.wpDist).toFixed(1)}NM`, act: true },
      { id: '', dtk: '', dis: '' },
    ] : [{ id: '_____', dtk: '___°', dis: '____NM' }, { id: '', dtk: '', dis: '' }, { id: '', dtk: '', dis: '' }];
    rows.forEach((r, i) => {
      setText(fplRows[i].id, r.id); setText(fplRows[i].dtk, r.dtk); setText(fplRows[i].dis, r.dis);
      const c = r.act ? '#ff00ff' : '#fff';
      setAttr(fplRows[i].id, 'fill', c); setAttr(fplRows[i].dtk, 'fill', c); setAttr(fplRows[i].dis, 'fill', c);
    });
    show(fplActive, hasLeg);
    show(fplG, !Windows.isOpen());

    // --- ALT hold reference ---
    // Pressing ALT holds the altitude you're at (rounded to 10 ft). Only an automatic capture
    // from ALTS levels off at the selected altitude.
    if (s.apAlt && !prevApAlt) {
      const captured = prevAltArm && Math.abs(alt - num(s.altBug)) < 300;
      altHoldRef = captured ? Math.round(num(s.altBug)) : Math.round(alt / 10) * 10;
    }
    prevApAlt = !!s.apAlt;
    prevAltArm = !!s.apAltArm;

    // --- AFCS mode annunciator ---
    const afOn = ok && (s.ap || s.fd);
    show(afcs, afOn);
    if (afOn) {
      let latA = 'ROL', latB = '';
      if (s.apApr && (s.nav1Loc && !gps)) latA = 'LOC';
      else if ((s.apNav || s.apApr) && gps) latA = 'GPS';
      else if (s.apNav) latA = 'VOR';
      else if (s.apBc) latA = 'BC';
      else if (s.apHdg) latA = 'HDG';
      if (s.apAprArm && latA !== 'LOC' && latA !== 'GPS') latB = gps ? 'GPS' : 'LOC';
      let verA = 'PIT', ref = `${Math.round(num(s.pitRef))}°`, verB = '';
      if (s.apGs) { verA = 'GS'; ref = ''; }
      else if (s.apAlt) { verA = 'ALT'; ref = `${altHoldRef}FT`; }
      else if (s.apFlc) { verA = 'FLC'; ref = `${Math.round(num(s.spdBug))}KT`; }
      else if (s.apVs) { verA = 'VS'; ref = `${Math.round(num(s.vsBug))}FPM`; }
      if (s.apGsArm) verB = 'GS';
      else if (s.apAltArm && !s.apAlt) verB = 'ALTS';
      setText(afLatA, latA); setText(afLatB, latB);
      setText(afAp, s.ap ? 'AP' : '');
      setText(afVerA, verA); setText(afVerRef, ref); setText(afVerB, verB);
    }

    // --- bottom row ---
    setText(oatT, `${Math.round(num(s.oat))}°C`);
    const codeStr = xpdrEntry != null ? xpdrEntry.padEnd(4, '_') : (s.xpdr != null ? Math.round(s.xpdr).toString(16).padStart(4, '0') : '----');
    setText(xpdrCodeT, codeStr);
    setAttr(xpdrCodeT, 'fill', xpdrEntry != null ? '#00ffff' : (s.xpdrState >= 3 ? '#00ff00' : '#fff'));
    const mode = ['OFF', 'STBY', 'TST', 'ON', 'ALT'][Math.round(num(s.xpdrState, 1))] || 'STBY';
    setText(xpdrModeT, mode);
    setAttr(xpdrModeT, 'fill', s.xpdrState >= 3 ? '#00ff00' : '#fff');
    const now = new Date();
    setText(utcT, now.toISOString().slice(11, 19));
  }

  return {
    update, opts, vspeeds,
    setXpdrEntry: (v) => { xpdrEntry = v; },
    getXpdrEntry: () => xpdrEntry,
  };
})();
