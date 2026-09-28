// NAV / COM frequency windows and the center navigation-status box (shared by PFD and MFD)
const TopBar = (() => {
  const svg = document.getElementById('topBar');
  const { el, text, setText, setAttr, show } = U;
  const tuning = { nav: 1, com: 1 }; // which radio the dual knobs currently tune

  el('rect', { x: 0, y: 0, width: 1024, height: 58, fill: '#000' }, svg);
  const line = { stroke: '#8c8c8c', 'stroke-width': 1.5, fill: 'none' };
  el('rect', { x: 2, y: 2, width: 246, height: 54, ...line }, svg);
  el('rect', { x: 254, y: 2, width: 516, height: 54, ...line }, svg);
  el('rect', { x: 776, y: 2, width: 246, height: 54, ...line }, svg);

  const F = { 'font-size': 22, 'font-weight': 600 };

  // ---- NAV window: standby (left, tuning box) ↔ active (right) ----
  ['N', 'A', 'V'].forEach((c, i) => text(svg, 12, 18 + i * 15, c, { fill: '#fff', 'font-size': 13, 'text-anchor': 'middle' }));
  text(svg, 25, 22, '1', { fill: '#fff', 'font-size': 13 });
  text(svg, 25, 49, '2', { fill: '#fff', 'font-size': 13 });
  const navBox = el('rect', { x: 36, y: 6, width: 90, height: 23, fill: 'none', stroke: '#00ffff', 'stroke-width': 2 }, svg);
  const navArrow = text(svg, 146, 24, '↔', { fill: '#00ffff', 'font-size': 20, 'text-anchor': 'middle' });
  const nav = [1, 2].map((n) => ({
    sby: text(svg, 81, n === 1 ? 24 : 50, '---.--', { ...F, fill: '#fff', 'text-anchor': 'middle' }),
    act: text(svg, 206, n === 1 ? 24 : 50, '---.--', { ...F, fill: '#fff', 'text-anchor': 'middle' }),
  }));

  // ---- COM window: active (left) ↔ standby (right, tuning box) ----
  const comBox = el('rect', { x: 894, y: 6, width: 100, height: 23, fill: 'none', stroke: '#00ffff', 'stroke-width': 2 }, svg);
  const comArrow = text(svg, 872, 24, '↔', { fill: '#00ffff', 'font-size': 20, 'text-anchor': 'middle' });
  const com = [1, 2].map((n) => ({
    act: text(svg, 822, n === 1 ? 24 : 50, '---.---', { ...F, fill: '#fff', 'text-anchor': 'middle' }),
    sby: text(svg, 944, n === 1 ? 24 : 50, '---.---', { ...F, fill: '#fff', 'text-anchor': 'middle' }),
  }));
  text(svg, 1000, 22, '1', { fill: '#fff', 'font-size': 13, 'text-anchor': 'middle' });
  text(svg, 1000, 49, '2', { fill: '#fff', 'font-size': 13, 'text-anchor': 'middle' });
  ['C', 'O', 'M'].forEach((c, i) => text(svg, 1012, 18 + i * 15, c, { fill: '#fff', 'font-size': 13, 'text-anchor': 'middle' }));

  // ---- Center (PFD): active leg / DIS / BRG ----
  const pfdCenter = el('g', {}, svg);
  el('line', { x1: 254, y1: 30, x2: 770, y2: 30, ...line, 'stroke-width': 1 }, pfdCenter);
  el('line', { x1: 426, y1: 30, x2: 426, y2: 56, ...line, 'stroke-width': 1 }, pfdCenter);
  el('line', { x1: 598, y1: 30, x2: 598, y2: 56, ...line, 'stroke-width': 1 }, pfdCenter);
  const leg = text(pfdCenter, 420, 23, '', { fill: '#ff00ff', 'font-size': 20, 'text-anchor': 'middle', 'font-weight': 600 });
  text(pfdCenter, 560, 23, 'DIS', { fill: '#fff', 'font-size': 14 });
  const dis = text(pfdCenter, 592, 23, '', { fill: '#ff00ff', 'font-size': 20, 'font-weight': 600 });
  text(pfdCenter, 680, 23, 'BRG', { fill: '#fff', 'font-size': 14 });
  const brg = text(pfdCenter, 712, 23, '', { fill: '#ff00ff', 'font-size': 20, 'font-weight': 600 });

  // ---- Center (MFD): GS / DTK / TRK / ETE + page title ----
  const mfdCenter = el('g', {}, svg);
  el('line', { x1: 254, y1: 30, x2: 770, y2: 30, ...line, 'stroke-width': 1 }, mfdCenter);
  const fields = ['GS', 'DTK', 'TRK', 'ETE'].map((lbl, i) => {
    const x = 262 + i * 128;
    text(mfdCenter, x, 23, lbl, { fill: '#fff', 'font-size': 14 });
    return text(mfdCenter, x + 42, 23, '', { fill: '#ff00ff', 'font-size': 20, 'font-weight': 600 });
  });
  const title = text(mfdCenter, 512, 50, 'MAP - NAVIGATION MAP', { fill: '#fff', 'font-size': 16, 'text-anchor': 'middle' });

  const f2 = (v) => (v > 100 ? v.toFixed(2) : '---.--');
  const f3 = (v) => (v > 100 ? v.toFixed(3) : '---.---');

  function update(s, page) {
    const navSrc = s.gpsDrivesNav1 ? 0 : 1; // CDI source (NAV1 when GPS isn't driving)
    [1, 2].forEach((n, i) => {
      setText(nav[i].sby, f2(s[`nav${n}s`]));
      setText(nav[i].act, f2(s[`nav${n}`]));
      setAttr(nav[i].act, 'fill', navSrc === n ? '#00ff00' : '#fff');
      setText(com[i].act, f3(s[`com${n}`]));
      setText(com[i].sby, f3(s[`com${n}s`]));
      setAttr(com[i].act, 'fill', s[`com${n}Tx`] ? '#00ff00' : '#fff');
    });
    const ny = tuning.nav === 1 ? 6 : 32;
    setAttr(navBox, 'y', ny);
    setAttr(navArrow, 'y', ny + 18);
    const cy = tuning.com === 1 ? 6 : 32;
    setAttr(comBox, 'y', cy);
    setAttr(comArrow, 'y', cy + 18);

    show(pfdCenter, page === 'PFD');
    show(mfdCenter, page === 'MFD');
    const hasLeg = s.wpNext && s.wpNext.length > 0;
    if (page === 'PFD') {
      setText(leg, hasLeg ? `${s.wpPrev || ''} ➔ ${s.wpNext}` : '');
      setText(dis, hasLeg && s.wpDist != null ? `${s.wpDist.toFixed(1)}NM` : '');
      setText(brg, hasLeg && s.wpBrg != null ? `${U.pad3(s.wpBrg)}°` : '');
    } else {
      setText(fields[0], `${Math.round(U.num(s.gs))}KT`);
      setText(fields[1], hasLeg && s.wpDtk != null ? `${U.pad3(s.wpDtk)}°` : '___°');
      setText(fields[2], s.trk != null && U.num(s.gs) > 2 ? `${U.pad3(s.trk)}°` : '___°');
      setText(fields[3], hasLeg ? U.fmtTime(s.wpEte) : '__:__');
    }
  }

  return { update, tuning, setTitle: (t) => setText(title, t) };
})();
