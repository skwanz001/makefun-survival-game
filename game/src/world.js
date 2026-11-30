// The valley: terrain, gatherables, the hearth, and the day/night clock.
// World generation is pure — same seed, same valley — so screenshots are
// reproducible and the judge sees the same world the player plays in.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

// A gatherable node: a dead ember tree, a stone, or a berry bush.
function scatter(rng, count, kind, minDistFromHearth) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard++;
    const x = rng.range(70, CONFIG.worldW - 70);
    const y = rng.range(70, CONFIG.worldH - 70);
    const dx = x - CONFIG.worldW / 2;
    const dy = y - CONFIG.worldH / 2;
    if (Math.hypot(dx, dy) < minDistFromHearth) continue;
    if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 46)) continue;
    nodes.push({
      kind,
      x,
      y,
      // Trees need chops, bushes regrow berries, stones are one-and-done.
      hp: kind === 'tree' ? CONFIG.treeChops : 1,
      maxHp: kind === 'tree' ? CONFIG.treeChops : 1,
      berries: kind === 'bush' ? CONFIG.berriesPerBush : 0,
      wobble: rng.range(0, Math.PI * 2), // per-node phase for sway/glow
      size: rng.range(0.85, 1.25),
    });
  }
  return nodes;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const hearth = { x: CONFIG.worldW / 2, y: CONFIG.worldH / 2, fuel: 55 };
  const world = {
    seed,
    hearth,
    trees: scatter(rng, CONFIG.treeCount, 'tree', 150),
    rocks: scatter(rng, CONFIG.rockCount, 'rock', 120),
    bushes: scatter(rng, CONFIG.bushCount, 'bush', 120),
    // Ash drifts: pure decoration, darker patches on the ground.
    ash: Array.from({ length: CONFIG.ashPatchCount }, () => ({
      x: rng.range(40, CONFIG.worldW - 40),
      y: rng.range(40, CONFIG.worldH - 40),
      r: rng.range(18, 70),
    })),
    // Ember motes drifting in the air, drawn as floating sparks.
    motes: Array.from({ length: 90 }, () => ({
      x: rng.range(0, CONFIG.worldW),
      y: rng.range(0, CONFIG.worldH),
      r: rng.range(1, 2.6),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(6, 22),
    })),
    traps: [], // built spike traps: { x, y, killsLeft }
    torches: [], // lit torches: { x, y, life }
    // Clock: t runs 0..1 over one day+night. day while t < dayFrac.
    clock: 0.08, // start in the morning, sun already up
    day: 1,
    dayFrac: CONFIG.dayLength / (CONFIG.dayLength + CONFIG.nightLength),
  };
  return world;
}

// Advance the clock by dt seconds. Returns 'dawn' when a new day begins
// (the moment a survived night ends) or 'dusk' when night falls.
export function tickClock(world, dt) {
  const span = CONFIG.dayLength + CONFIG.nightLength;
  const before = world.clock;
  world.clock += dt / span;
  if (world.clock >= 1) {
    world.clock -= 1;
    world.day += 1;
    return 'dawn';
  }
  if (before < world.dayFrac && world.clock >= world.dayFrac) return 'dusk';
  return null;
}

export function isDay(world) {
  return world.clock < world.dayFrac;
}

// 0 at sunrise, 1 at sunset, for shading the sky.
export function dayProgress(world) {
  return Math.min(1, world.clock / world.dayFrac);
}

// 0 just after dusk, 1 just before dawn.
export function nightProgress(world) {
  return Math.min(1, (world.clock - world.dayFrac) / (1 - world.dayFrac));
}

// The hearth's light radius right now: bright while fed, dying as fuel runs out.
export function hearthLightRadius(world) {
  return CONFIG.hearthLightBase + world.hearth.fuel * CONFIG.hearthLightPerFuel;
}

// Burn fuel; returns true the moment the fire dies.
export function burnHearth(world, dt) {
  if (world.hearth.fuel <= 0) return false;
  world.hearth.fuel = Math.max(0, world.hearth.fuel - CONFIG.hearthBurnPerSec * dt);
  return world.hearth.fuel === 0;
}

// All gatherable nodes in one list, for render and interaction.
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

// Nearest node of any kind within range of (x, y), or null.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of allNodes(world)) {
    if (n.hp <= 0 && n.kind !== 'bush') continue;
    if (n.kind === 'bush' && n.berries <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
