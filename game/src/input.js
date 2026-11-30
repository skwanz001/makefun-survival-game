// Keyboard and mouse input, kept apart from the game rules: this file only
// reports what the player pressed, the game decides what it means.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys hit since the last consume (edge trigger)
  let mouse = { x: 0, y: 0, down: false, clicked: false };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault(); // keep the page from scrolling while playing
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.down = true;
    mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    // Held down right now (movement).
    held(...names) {
      return names.some((n) => keys.has(n));
    },
    // Tapped since the last frame; each tap is reported once.
    tapped(...names) {
      for (const n of names) {
        if (pressed.has(n)) {
          pressed.delete(n);
          return n;
        }
      }
      return null;
    },
    // Mouse click since the last frame, in canvas pixels.
    click() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.x, y: mouse.y };
    },
    mousePos() {
      return { x: mouse.x, y: mouse.y };
    },
    // A fresh tap of Enter/Space/click that starts the game from a menu.
    confirm() {
      return this.tapped('Enter', ' ') !== null || this.click() !== null;
    },
    // Clear edge-triggered state (called once per frame by the loop).
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
    // Test hook: feed a synthetic key the same way a real key arrives.
    _testKey(key, down) {
      const k = key.length === 1 ? key.toLowerCase() : key;
      if (down) {
        if (!keys.has(k)) pressed.add(k);
        keys.add(k);
      } else {
        keys.delete(k);
      }
    },
  };
}
