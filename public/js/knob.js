// Touch-first rotary knobs and keys.
//   Knob: tap the right half = one click clockwise, left half = one click counter-clockwise,
//         drag around (or swipe) = continuous turning, tap the center or press & hold = PUSH.
//   Key:  fires on touch-down; keys with a long-press function fire that after holding.
const Input = (() => {
  const HOLD_MS = 550;
  const ANGLE_STEP = 24;   // degrees of finger travel per detent when circling the knob
  const LINEAR_STEP = 16;  // px of swipe per detent near the center

  function capture(el, e) {
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }

  function knob(el, { onTurn, onPush }) {
    const grip = el.querySelector('.grip') || el;
    let rot = 0, active = null;
    if (onPush) el.classList.add('hasPush');

    function center() {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    }
    function turn(dir) {
      rot += dir * 20;
      grip.style.transform = `rotate(${rot}deg)`;
      onTurn && onTurn(dir);
    }

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      capture(el, e);
      const c = center();
      active = {
        id: e.pointerId, c, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY,
        ang: Math.atan2(e.clientY - c.y, e.clientX - c.x) * 180 / Math.PI,
        // gesture mode is fixed at touch-down so direction never flips mid-drag
        circular: Math.hypot(e.clientX - c.x, e.clientY - c.y) > c.w * 0.3,
        accA: 0, accL: 0, drag: false, pushed: false,
        hold: onPush ? setTimeout(() => {
          if (!active || active.drag) return;
          active.pushed = true;
          el.classList.add('pushed');
          setTimeout(() => el.classList.remove('pushed'), 220);
          onPush();
        }, HOLD_MS) : null,
      };
      el.classList.add('touching');
    });

    el.addEventListener('pointermove', (e) => {
      if (!active || e.pointerId !== active.id || active.pushed) return;
      const { c } = active;
      if (!active.drag && Math.hypot(e.clientX - active.sx, e.clientY - active.sy) > 7) {
        active.drag = true;
        clearTimeout(active.hold);
      }
      if (!active.drag) return;
      const rad = Math.hypot(e.clientX - c.x, e.clientY - c.y);
      const ang = Math.atan2(e.clientY - c.y, e.clientX - c.x) * 180 / Math.PI;
      if (active.circular) {
        let d = ang - active.ang;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        if (rad > c.w * 0.12) active.accA += d; // angle is meaningless right at the center
        while (Math.abs(active.accA) >= ANGLE_STEP) {
          const dir = Math.sign(active.accA);
          active.accA -= dir * ANGLE_STEP;
          turn(dir);
        }
      } else {
        active.accL += (e.clientX - active.lx) - (e.clientY - active.ly);
        while (Math.abs(active.accL) >= LINEAR_STEP) {
          const dir = Math.sign(active.accL);
          active.accL -= dir * LINEAR_STEP;
          turn(dir);
        }
      }
      active.ang = ang;
      active.lx = e.clientX;
      active.ly = e.clientY;
    });

    function end(e) {
      if (!active || e.pointerId !== active.id) return;
      clearTimeout(active.hold);
      if (!active.drag && !active.pushed && e.type === 'pointerup') {
        const { c } = active;
        // a tap on the middle of a knob is a PUSH, like clicking the knob center in the sim
        if (onPush && Math.hypot(active.sx - c.x, active.sy - c.y) < c.w * 0.22) {
          el.classList.add('pushed');
          setTimeout(() => el.classList.remove('pushed'), 220);
          onPush();
        } else {
          turn(e.clientX < c.x ? -1 : 1);
        }
      }
      active = null;
      el.classList.remove('touching');
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function key(el, { onPress, onLong, longMs = 1500 }) {
    let timer = null, longFired = false, down = false;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      capture(el, e);
      el.classList.add('pressed');
      down = true;
      longFired = false;
      if (onLong) {
        timer = setTimeout(() => { longFired = true; onLong(); }, longMs);
      } else if (onPress) {
        onPress();
      }
    });
    const up = (e) => {
      if (!down) return;
      down = false;
      el.classList.remove('pressed');
      clearTimeout(timer);
      if (onLong && !longFired && e.type === 'pointerup' && onPress) onPress();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  return { knob, key };
})();
