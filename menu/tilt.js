const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.max(-1, Math.min(1, n));

export function enableTilt(link) {
  const face = link.querySelector('.face');
  let press = null, dragged = false;
  let x = 0, y = 0, vx = 0, vy = 0, aimX = 0, aimY = 0;
  let frame = 0, last = 0;

  function aim(horizontal, vertical) {
    aimX = reduced.matches ? 0 : horizontal;
    aimY = reduced.matches ? 0 : vertical;
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(move);
    }
  }

  function move(now) {
    // A damped spring, integrated in small steps even on slower displays.
    let remaining = Math.min(.05, (now - last) / 1000);
    last = now;
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 120);
      vx += ((aimX - x) * 280 - 24 * vx) * dt;
      vy += ((aimY - y) * 280 - 24 * vy) * dt;
      x += vx * dt;
      y += vy * dt;
      remaining -= dt;
    }
    const settled = Math.hypot(x - aimX, y - aimY, vx / 16, vy / 16) < .001;
    if (settled) { x = aimX; y = aimY; vx = vy = 0; }
    face.style.transform = 'rotateX(' + (-y * 23) + 'deg) rotateY(' + (x * 31) + 'deg)';
    face.style.setProperty('--light-x', (50 - x * 52) + '%');
    face.style.setProperty('--light-y', (Math.hypot(x, y) * 40 - y * 42) + '%');
    frame = settled ? 0 : requestAnimationFrame(move);
  }

  link.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: x, startY: y,
              bounds: link.getBoundingClientRect() };
    link.setPointerCapture(e.pointerId);
  };

  function track(e) {
    if (!press || press.id !== e.pointerId) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!dragged && Math.hypot(dx, dy) < 8) return;
    dragged = true;
    aim(clamp(press.startX + 2.4 * dx / press.bounds.width),
        clamp(press.startY + 2.4 * dy / press.bounds.height));
  }

  link.onpointermove = e => {
    if (press) return track(e);
    if (e.pointerType !== 'mouse' || e.buttons || reduced.matches) return;
    const r = link.getBoundingClientRect();
    aim((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5);
  };
  function release(e) {
    if (e && press?.id !== e.pointerId) return;
    if (e?.type === 'pointerup') track(e);
    press = null;
    aim(0, 0);
  }
  link.onpointerup = link.onpointercancel = link.onlostpointercapture = release;
  link.onpointerleave = () => { if (!press) aim(0, 0); };
  window.addEventListener('blur', () => release());
  link.onclick = e => {
    // A browser can synthesize a click after a captured drag.
    if (dragged && e.detail !== 0) e.preventDefault();
  };
}
