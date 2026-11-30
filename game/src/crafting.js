// Inventory and building: what gathering buys, and what it costs.
// Every rule here is a trade — wood spent on a trap is wood not feeding
// the fire — which is the game's central choice.
import { CONFIG } from './config.js';
import { nearestNode } from './world.js';

// Gather the nearest node in range. Returns a message for the HUD, or null.
export function gather(player, world) {
  const node = nearestNode(world, player.x, player.y, CONFIG.gatherRange);
  if (!node) return null;
  if (node.kind === 'tree') {
    node.hp -= 1;
    if (node.hp > 0) return { kind: 'chop', text: `Menebang… ${node.hp} lagi` };
    player.inv.wood += CONFIG.woodPerTree;
    return { kind: 'wood', text: `+${CONFIG.woodPerTree} kayu ember` };
  }
  if (node.kind === 'rock') {
    node.hp = 0;
    player.inv.stone += CONFIG.stonePerRock;
    return { kind: 'stone', text: `+${CONFIG.stonePerRock} batu` };
  }
  // Bush: pick its berries, it regrows later.
  const got = node.berries;
  node.berries = 0;
  node.regrowAt = (node.regrowAt ?? 0) + 45; // seconds until berries return
  player.inv.berry += got;
  return { kind: 'berry', text: `+${got} beri api` };
}

// Regrow picked bushes over time (called once per second by the loop).
export function regrowBushes(world, dt) {
  for (const b of world.bushes) {
    if (b.berries === 0 && b.regrowAt !== undefined) {
      b.regrowAt -= dt;
      if (b.regrowAt <= 0) {
        b.berries = CONFIG.berriesPerBush;
        b.regrowAt = undefined;
      }
    }
  }
}

// Feed one wood to the hearth. Returns false when there is nothing to feed.
export function feedHearth(player, world) {
  if (player.inv.wood <= 0) return false;
  player.inv.wood -= 1;
  world.hearth.fuel = Math.min(CONFIG.hearthFuelMax, world.hearth.fuel + CONFIG.hearthFuelPerWood);
  return true;
}

// Eat a raw berry anywhere. Returns false with an empty pack.
export function eatBerry(player) {
  if (player.inv.berry <= 0) return false;
  player.inv.berry -= 1;
  player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.berryHunger);
  return true;
}

// Cook a berry at the hearth: more food, but it costs a trip back to the fire.
export function cookBerry(player, world) {
  if (player.inv.berry <= 0) return { ok: false, why: 'Tidak ada beri' };
  const d = Math.hypot(player.x - world.hearth.x, player.y - world.hearth.y);
  if (d > CONFIG.cookRange) return { ok: false, why: 'Harus dekat perapian' };
  player.inv.berry -= 1;
  player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.cookedHunger);
  return { ok: true, why: '' };
}

function canAfford(player, cost) {
  return player.inv.wood >= (cost.wood ?? 0) && player.inv.stone >= (cost.stone ?? 0);
}

function pay(player, cost) {
  player.inv.wood -= cost.wood ?? 0;
  player.inv.stone -= cost.stone ?? 0;
}

// Place a spike trap at the player's feet. Returns a result for the HUD.
export function buildTrap(player, world) {
  if (!canAfford(player, CONFIG.trapCost)) return { ok: false, why: 'Butuh 2 kayu + 1 batu' };
  pay(player, CONFIG.trapCost);
  world.traps.push({ x: player.x, y: player.y, killsLeft: CONFIG.trapKills });
  return { ok: true, why: '' };
}

// Light a torch where the player stands: a small moving-safe light.
export function buildTorch(player, world) {
  if (!canAfford(player, CONFIG.torchCost)) return { ok: false, why: 'Butuh 1 kayu' };
  pay(player, CONFIG.torchCost);
  world.torches.push({ x: player.x, y: player.y, life: CONFIG.torchLifeSec });
  return { ok: true, why: '' };
}

// Burn torches down; returns how many went out this tick.
export function burnTorches(world, dt) {
  let out = 0;
  for (let i = world.torches.length - 1; i >= 0; i--) {
    world.torches[i].life -= dt;
    if (world.torches[i].life <= 0) {
      world.torches.splice(i, 1);
      out++;
    }
  }
  return out;
}

// A wraith stepping on a trap dies; the trap breaks after its kills run out.
export function trapHit(world, wraith) {
  for (let i = world.traps.length - 1; i >= 0; i--) {
    const t = world.traps[i];
    if (Math.hypot(wraith.x - t.x, wraith.y - t.y) < CONFIG.trapRadius + wraith.r) {
      t.killsLeft -= 1;
      if (t.killsLeft <= 0) world.traps.splice(i, 1);
      return true;
    }
  }
  return false;
}
