// The living things: the hearth-keeper, the ash wraiths, and the particles
// that make hits and pickups read instantly.
import { CONFIG } from './config.js';
import { hearthLightRadius, isDay } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: CONFIG.playerRadius,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    // Inventory: the small pack the HUD shows.
    inv: { wood: 0, stone: 0, berry: 0 },
    facing: 1, // 1 right, -1 left (for the axe swing and the sprite)
    swing: 0, // seconds left of the axe swing animation
    swingCd: 0, // cooldown before the next swing
    hurtCd: 0, // brief invulnerability after taking a hit
    moving: false,
    walkPhase: 0,
    dead: false,
  };
}

// Move the player by held keys, clamped to the valley. Returns true while moving.
export function movePlayer(player, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.held('a', 'ArrowLeft')) dx -= 1;
  if (input.held('d', 'ArrowRight')) dx += 1;
  if (input.held('w', 'ArrowUp')) dy -= 1;
  if (input.held('s', 'ArrowDown')) dy += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    player.x = Math.max(player.r, Math.min(CONFIG.worldW - player.r, player.x + dx * CONFIG.playerSpeed * dt));
    player.y = Math.max(player.r, Math.min(CONFIG.worldH - player.r, player.y + dy * CONFIG.playerSpeed * dt));
    if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    player.walkPhase += dt * 10;
  }
  if (player.swingCd > 0) player.swingCd -= dt;
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtCd > 0) player.hurtCd -= dt;
  return player.moving;
}

// Start an axe swing if the cooldown allows it.
export function swingAxe(player) {
  if (player.swingCd > 0) return false;
  player.swing = 0.28;
  player.swingCd = 0.45;
  return true;
}

// The axe's hit zone this frame: an arc in front of the player.
export function axeHitZone(player) {
  const cx = player.x + player.facing * 26;
  return { x: cx, y: player.y, r: CONFIG.axeRange };
}

// Drain hunger; starve when it hits zero. Returns 'starving' while empty.
export function drainHunger(player, dt) {
  player.hunger = Math.max(0, player.hunger - CONFIG.hungerDrainPerSec * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - CONFIG.starveDamagePerSec * dt);
    if (player.health <= 0) player.dead = true;
    return 'starving';
  }
  return null;
}

// --- Wraiths ---------------------------------------------------------------

export function createWraith(x, y, night) {
  return {
    x,
    y,
    r: 16,
    hp: CONFIG.wraithHp,
    speed: CONFIG.wraithBaseSpeed + CONFIG.wraithSpeedPerNight * night,
    touchCd: 0,
    phase: Math.random() * Math.PI * 2,
    // Wraiths drift and wobble; they never walk in a straight line.
    wobble: 0,
    dead: false,
  };
}

// Spawn tonight's wraiths just outside the camera, in the dark.
export function spawnNightWraiths(world, player, night, rng) {
  const count = CONFIG.wraithsPerNight(night);
  const out = [];
  for (let i = 0; i < count; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(560, 760);
    out.push(createWraith(
      Math.max(30, Math.min(CONFIG.worldW - 30, player.x + Math.cos(angle) * dist)),
      Math.max(30, Math.min(CONFIG.worldH - 30, player.y + Math.sin(angle) * dist)),
      night,
    ));
  }
  return out;
}

// One wraith's step: hunt the player, but never cross lit ground — the
// firelight is the wall. A wraith at the edge paces and waits for the
// light to die. Returns 'hit' when it touches the player.
export function stepWraith(w, world, player, dt, time) {
  if (w.touchCd > 0) w.touchCd -= dt;
  w.wobble += dt * 3;
  const dx = player.x - w.x;
  const dy = player.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Sideways wobble so the approach reads as stalking, not sliding.
  const px = -dy / dist;
  const py = dx / dist;
  const wob = Math.sin(w.wobble + w.phase) * 0.45;
  let mx = dx / dist + px * wob;
  let my = dy / dist + py * wob;
  const mLen = Math.hypot(mx, my) || 1;
  mx /= mLen;
  my /= mLen;

  const nx = w.x + mx * w.speed * dt;
  const ny = w.y + my * w.speed * dt;
  // Lit ground: inside the hearth's glow, or near a burning torch.
  const inLight = (x, y) => {
    if (Math.hypot(x - world.hearth.x, y - world.hearth.y) < hearthLightRadius(world)) return true;
    return world.torches.some((t) => Math.hypot(x - t.x, y - t.y) < CONFIG.torchLightRadius);
  };
  // Day banishes them outright; at night they stop at the light's edge.
  if (!isDay(world) && !inLight(nx, ny)) {
    w.x = nx;
    w.y = ny;
  } else if (!isDay(world) && inLight(w.x, w.y)) {
    // Caught inside the light (a torch was lit under it): flee outward.
    w.x -= mx * w.speed * dt * 0.8;
    w.y -= my * w.speed * dt * 0.8;
  }
  if (dist < player.r + w.r + 2 && w.touchCd <= 0 && player.hurtCd <= 0) {
    w.touchCd = CONFIG.wraithTouchCooldownSec;
    player.hurtCd = 0.7;
    player.health = Math.max(0, player.health - CONFIG.wraithTouchDamage);
    if (player.health <= 0) player.dead = true;
    return 'hit';
  }
  return null;
}

// --- Particles ---------------------------------------------------------------

export function createParticles() {
  return [];
}

export function burst(particles, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 20,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
