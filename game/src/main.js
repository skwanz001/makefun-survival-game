// EMBERHOLD — the game loop: title, play, victory, defeat. One frame is:
// read input, move and act, advance the clock and the creatures, then draw.
// The keeper survives three nights; dawn of the fourth day is the win.
import { CONFIG } from './config.js';
import { createWorld, tickClock, isDay, burnHearth, nearestNode } from './world.js';
import { createInput } from './input.js';
import {
  createPlayer, movePlayer, swingAxe, axeHitZone, drainHunger,
  createWraith, spawnNightWraiths, stepWraith,
  createParticles, burst, stepParticles,
} from './entities.js';
import {
  gather, regrowBushes, feedHearth, eatBerry, cookBerry,
  buildTrap, buildTorch, burnTorches, trapHit,
} from './crafting.js';
import { createRenderer } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.viewW;
canvas.height = CONFIG.viewH;
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const params = new URLSearchParams(location.search);

// The whole game in one object, so the renderer and the screenshot presets
// read the same state the loop writes.
function newGame(seed) {
  const world = createWorld(seed);
  return {
    phase: 'title', // title | play | over
    won: false,
    seed,
    world,
    player: createPlayer(world.hearth.x + 90, world.hearth.y + 60),
    wraiths: [],
    particles: createParticles(),
    camera: { x: 0, y: 0 },
    nightsSurvived: 0,
    wraithsSlain: 0,
    woodGathered: 0,
    nightSpawned: false, // wraiths for the current night already spawned
    prompt: '',
    toast: '',
    toastT: 0,
    time: 0,
    stats: { nights: 0, slain: 0, wood: 0, score: 0 },
  };
}

let game = newGame(7);

function showToast(text) {
  game.toast = text;
  game.toastT = 2.2;
}

// What the bottom-center prompt says: the nearest usable thing.
function updatePrompt() {
  const { player, world } = game;
  const node = nearestNode(world, player.x, player.y, CONFIG.gatherRange);
  const dFire = Math.hypot(player.x - world.hearth.x, player.y - world.hearth.y);
  if (node) {
    game.prompt = node.kind === 'tree'
      ? 'E — Tebang pohon ember'
      : node.kind === 'rock'
        ? 'E — Ambil batu'
        : 'E — Petik beri api';
    return;
  }
  if (dFire < 90 && player.inv.wood > 0) {
    game.prompt = 'E — Beri kayu ke perapian';
    return;
  }
  if (dFire < CONFIG.cookRange && player.inv.berry > 0) {
    game.prompt = '3 — Masak beri di perapian (+45 lapar)';
    return;
  }
  game.prompt = '';
}

// One interaction key: E gathers, feeds the fire, or picks berries.
function doInteract() {
  const { player, world } = game;
  const node = nearestNode(world, player.x, player.y, CONFIG.gatherRange);
  if (node) {
    const res = gather(player, world);
    if (res) {
      if (res.kind === 'wood') {
        game.woodGathered += CONFIG.woodPerTree;
        burst(game.particles, node.x, node.y - 20, '#ffb347', 10, 90);
        sfx.chop();
      } else if (res.kind === 'stone') {
        burst(game.particles, node.x, node.y, '#b8bcc9', 8, 70);
        sfx.pickup();
      } else {
        burst(game.particles, node.x, node.y - 10, '#e5484d', 8, 60);
        sfx.pickup();
      }
      showToast(res.text);
    }
    return;
  }
  const dFire = Math.hypot(player.x - world.hearth.x, player.y - world.hearth.y);
  if (dFire < 90) {
    if (feedHearth(player, world)) {
      showToast('Api menyala lebih terang (+30 bahan bakar)');
      burst(game.particles, world.hearth.x, world.hearth.y - 20, '#ffd166', 14, 110);
      sfx.build();
    } else {
      showToast('Tidak ada kayu — tebang pohon dulu');
    }
  }
}

function doBuild(kind) {
  const { player, world } = game;
  let res;
  if (kind === 'trap') res = buildTrap(player, world);
  else if (kind === 'torch') res = buildTorch(player, world);
  else res = cookBerry(player, world);
  if (res.ok) {
    if (kind === 'trap') showToast('Jebakan duri dipasang');
    else if (kind === 'torch') showToast('Obor menyala — cahaya kecil menemanmu');
    else showToast('Beri matang — lapar +45');
    burst(game.particles, player.x, player.y - 10, '#ffd166', 10, 80);
    sfx.build();
  } else {
    showToast(res.why);
  }
}

// Axe swing: hits wraiths in the arc, or chops the tree in front.
function doSwing() {
  const { player, world } = game;
  if (!swingAxe(player)) return;
  sfx.chop();
  const zone = axeHitZone(player);
  let hitSomething = false;
  for (const w of game.wraiths) {
    if (Math.hypot(w.x - zone.x, w.y - zone.y) < zone.r + w.r) {
      w.hp -= CONFIG.axeDamage;
      hitSomething = true;
      burst(game.particles, w.x, w.y, '#b78cff', 10, 100);
      if (w.hp <= 0) {
        w.dead = true;
        game.wraithsSlain += 1;
        showToast('Wraith hancur!');
        sfx.wraithDie();
      }
    }
  }
  // No wraith in range: the swing chops the tree ahead instead.
  if (!hitSomething) {
    const node = nearestNode(world, player.x + player.facing * 30, player.y, CONFIG.gatherRange);
    if (node && node.kind === 'tree') doInteract();
  }
}

function endGame(won) {
  game.phase = 'over';
  game.won = won;
  const score = game.nightsSurvived * 1000 + game.wraithsSlain * 150 + game.woodGathered * 20 + Math.ceil(game.player.health);
  game.stats = {
    nights: game.nightsSurvived,
    slain: game.wraithsSlain,
    wood: game.woodGathered,
    score,
  };
  if (won) sfx.win();
  else sfx.fireOut();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  game.time += dt;
  if (game.toastT > 0) game.toastT -= dt;

  if (game.phase === 'title') {
    unlockAudio();
    if (input.confirm()) {
      game.phase = 'play';
      unlockAudio();
    }
    // The valley idles behind the title: fire flickers, motes drift.
    burnHearth(game.world, dt * 0.2);
    renderer.draw(game, game.time);
    input.endFrame();
    return;
  }

  if (game.phase === 'over') {
    if (input.tapped('r', 'R')) {
      game = newGame(game.seed);
      game.phase = 'play';
    }
    renderer.draw(game, game.time);
    input.endFrame();
    return;
  }

  // --- play ---
  const { player, world } = game;
  movePlayer(player, input, dt);
  if (input.tapped('e', 'E')) doInteract();
  if (input.tapped(' ')) doSwing();
  if (input.tapped('q', 'Q')) {
    if (eatBerry(player)) {
      showToast('Makan beri (+25 lapar)');
      sfx.eat();
    } else showToast('Tidak ada beri — petik dari semak');
  }
  if (input.tapped('1')) doBuild('trap');
  if (input.tapped('2')) doBuild('torch');
  if (input.tapped('3')) doBuild('cook');
  if (input.tapped('m', 'M')) {
    showToast(toggleMute() ? 'Suara mati' : 'Suara hidup');
  }

  // Hunger always drains; starving hurts.
  drainHunger(player, dt);

  // The clock: dusk spawns the night's wraiths, dawn ends a survived night.
  const event = tickClock(world, dt);
  if (event === 'dusk') {
    game.nightSpawned = true;
    const night = world.day; // night N falls on day N
    const rng = { range: (a, b) => a + Math.random() * (b - a) };
    game.wraiths.push(...spawnNightWraiths(world, player, night, rng));
    showToast(`Malam ${night} datang — wraith keluar dari gelap!`);
    sfx.dusk();
  }
  if (event === 'dawn') {
    game.nightsSurvived += 1;
    game.wraiths = [];
    game.nightSpawned = false;
    regrowBushes(world, 999); // dawn regrows every bush at once
    if (game.nightsSurvived >= CONFIG.nightsToWin) {
      endGame(true);
    } else {
      showToast(`Fajar hari ${world.day} — kamu bertahan!`);
      sfx.dawn();
    }
  }

  // The fire burns down; an empty hearth leaves the keeper unguarded.
  const wasLit = world.hearth.fuel > 0;
  if (burnHearth(world, dt) && wasLit) {
    showToast('API PERAPIAN PADAM!');
    sfx.fireOut();
  }
  burnTorches(world, dt);
  regrowBushes(world, dt);

  // Wraiths hunt; traps and the axe answer.
  for (const w of game.wraiths) {
    if (w.dead) continue;
    if (trapHit(world, w)) {
      w.dead = true;
      game.wraithsSlain += 1;
      burst(game.particles, w.x, w.y, '#b78cff', 12, 120);
      showToast('Jebakan menangkap wraith!');
      sfx.wraithDie();
      continue;
    }
    if (stepWraith(w, world, player, dt, game.time) === 'hit') {
      burst(game.particles, player.x, player.y, '#e5484d', 10, 110);
      sfx.hurt();
    }
  }
  game.wraiths = game.wraiths.filter((w) => !w.dead);

  stepParticles(game.particles, dt);
  updatePrompt();

  // Camera follows the keeper, clamped to the valley.
  game.camera.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, player.x - CONFIG.viewW / 2));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, player.y - CONFIG.viewH / 2));

  if (player.dead) endGame(false);

  renderer.draw(game, game.time);
  input.endFrame();
}

// Screenshot presets and the self-test live beside the game (shots.js):
// they set up a state, then the normal loop renders it.
import('./shots.js').then((shots) => {
  shots.applyPreset(game, params, newGame);
  requestAnimationFrame(frame);
  // Headless verification: ?selftest=1 drives the real game with synthetic
  // keys and writes PASS/FAIL into #selftest and the page title.
  if (params.get('selftest') === '1') {
    setTimeout(() => shots.runSelfTest(game, input), 600);
  }
}).catch(() => {
  requestAnimationFrame(frame);
});

// Self-test hook for the headless check: window.__emberhold exposes the
// live game object, and ?selftest=1 runs scripted input through it.
window.__emberhold = {
  game: () => game,
  newGame,
  input,
};
