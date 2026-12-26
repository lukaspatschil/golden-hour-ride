// Look around: hold and drag on the picture (a finger on a touch screen) to turn your head; let go and the view eases back.
// The phone's Look buttons and look pad come in through st.glance and st.lookTo.
import { $ } from './dom';
import { st } from '../state';
import { createGaze, holdGaze, dragGaze, glanceGaze, lookGaze, type Gaze } from '../core/gaze';

export function initLook(): Gaze {
  const g = createGaze(), cv = $('c'), through = [$('hud'), $('minimap')];
  let id = -1, x = 0, y = 0, moved = 0;
  cv.addEventListener('pointerdown', e => {
    moved = 0;
    // the HUD and the minimap let clicks through to the picture, but a drag that starts on them is not a look
    const on = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    if (e.button || st.downhill || through.some(on)) return;      // the downhill: the mouse and a finger steer
    holdGaze(g); id = e.pointerId; x = e.clientX; y = e.clientY;
    cv.setPointerCapture(id); cv.classList.add('looking');
  });
  cv.addEventListener('pointermove', e => {
    if (!g.held || e.pointerId !== id) return;
    const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    dragGaze(g, dx, dy, innerWidth);
  });
  const drop = (e: PointerEvent) => { if (e.pointerId !== id) return; g.held = false; id = -1; cv.classList.remove('looking'); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', e => { drop(e); moved = 0; });
  // a drag is not a click: it must not close panels or leave the clean screen
  cv.addEventListener('click', e => { if (moved > 6) { moved = 0; e.stopImmediatePropagation(); } }, true);
  st.gaze = g;
  st.glance = side => { glanceGaze(g, side); return side === 'right' ? 'Looking right' : 'Looking left'; };
  st.lookTo = (yaw, pitch = 0) => lookGaze(g, yaw, pitch, performance.now());
  return g;
}
