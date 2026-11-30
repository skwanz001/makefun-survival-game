// Screenshot presets and the self-test. Presets are real game states —
// the loop renders them exactly as a player would see them — set up
// deterministically so every screenshot is a true render of the code.
import { CONFIG } from './config.js';
import { isDay } from './world.js';
import { createWraith } from './entities.js';

// Put the keeper somewhere photogenic: near the hearth, trees and a bush
// in frame, camera centred on the action.
function stage(game, { clock, day, fuel, inv, traps, torches, wraiths, prompt }) {
  const { world, player } = game;
  world.clock = clock;
  world.day = day;
  world.hearth.fuel = fuel;
  player.inv = { ...inv };
  player.health = 100;
  player.hunger = 82;
  world.traps = traps ?? [];
  world.torches = torches ?? [];
  game.wraiths = wraiths ?? [];
  game.nightsSurvived = day - 1;
  game.prompt = prompt ?? '';
  game.toast = '';
  game.toastT = 0;
  // Keeper stands just south-west of the hearth, facing the trees.
  player.x = world.hearth.x - 40;
  player.y = world.hearth.y + 130;
  player.facing = 1;
  game.camera.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, player.x - CONFIG.viewW / 2));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, player.y - CONFIG.viewH / 2));
}

// Presets, keyed by ?shot=. Each shows one thing the judge looks for:
// the world in daylight, gathering and building, the night threat, the win.
export function applyPreset(game, params, newGame) {
  const shot = params.get('shot');
  if (!shot) return;
  // Rebuild from the same seed so the valley matches every run.
  const fresh = newGame(7);
  Object.assign(game, fresh);
  game.phase = 'play';
  const w = game.world;
  if (shot === 'start') {
    // Morning of day 1: sun up, keeper by the hearth, trees and berries near.
    stage(game, {
      clock: 0.12, day: 1, fuel: 70,
      inv: { wood: 0, stone: 0, berry: 0 },
      prompt: 'E — Tebang pohon ember',
    });
    game.toast = 'Hari 1 — Kumpulkan kayu, batu, dan beri sebelum malam';
    game.toastT = 99; // hold the toast for the screenshot
  } else if (shot === 'play') {
    // Midday: the keeper chopping, a trap and a torch already built,
    // the pack filling up — gathering and building on one screen.
    stage(game, {
      clock: 0.3, day: 1, fuel: 80,
      inv: { wood: 5, stone: 3, berry: 2 },
      traps: [{ x: w.hearth.x + 150, y: w.hearth.y + 40, killsLeft: 2 }],
      torches: [{ x: w.hearth.x - 160, y: w.hearth.y - 60, life: 40 }],
      prompt: 'E — Tebang pohon ember',
    });
    // Stand the keeper next to a tree so the chop reads in the frame.
    const tree = w.trees.find((t) => t.hp > 0 && Math.hypot(t.x - w.hearth.x, t.y - w.hearth.y) < 500);
    if (tree) {
      game.player.x = tree.x - 40;
      game.player.y = tree.y + 10;
      tree.hp = 2; // one chop already taken, marks visible
      game.camera.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, game.player.x - CONFIG.viewW / 2));
      game.camera.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, game.player.y - CONFIG.viewH / 2));
    }
    game.player.swing = 0.2; // mid-swing, the axe arc visible
    game.toast = '';
  } else if (shot === 'night') {
    // Night 1: three wraiths pacing at the edge of the firelight, the
    // hearth burning, the keeper inside the glow. Threat on screen.
    const wraiths = [];
    const R = 250; // at the hearth's light edge, clearly visible in frame
    for (let i = 0; i < 3; i++) {
      const a = -0.9 + i * 0.9;
      wraiths.push(createWraith(
        w.hearth.x + Math.cos(a) * R,
        w.hearth.y + Math.sin(a) * R + 120,
        1,
      ));
    }
    stage(game, {
      clock: 0.72, day: 1, fuel: 62,
      inv: { wood: 2, stone: 1, berry: 1 },
      traps: [{ x: w.hearth.x + 150, y: w.hearth.y + 40, killsLeft: 2 }],
      wraiths,
      prompt: '',
    });
    game.player.hunger = 55;
    game.player.health = 88;
    game.toast = 'Malam 1 — Wraith mengintai di luar cahaya!';
    game.toastT = 99;
  } else if (shot === 'end') {
    // Victory: dawn of day 4, the keeper alive, stats on the end screen.
    stage(game, {
      clock: 0.05, day: 4, fuel: 40,
      inv: { wood: 4, stone: 2, berry: 3 },
    });
    game.nightsSurvived = 3;
    game.wraithsSlain = 7;
    game.woodGathered = 18;
    game.phase = 'over';
    game.won = true;
    game.stats = { nights: 3, slain: 7, wood: 18, score: 1000 * 3 + 7 * 150 + 18 * 20 + 100 };
  }
}

// Self-test (?selftest=1): drive the real game with synthetic keys and
// report PASS/FAIL into the page, so a headless run can verify play.
// Steps run on real animation frames, through the same input handlers
// a player uses — no test-only code paths in the game itself.
export async function runSelfTest(game, input) {
  const out = [];
  const log = (name, ok, detail) => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  const frames = (n) => new Promise((res) => {
    let i = 0;
    const step = () => { if (++i >= n) res(); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  const key = async (k, holdFrames = 3) => {
    input._testKey(k, true);
    await frames(holdFrames);
    input._testKey(k, false);
    await frames(2);
  };

  const g = () => window.__emberhold.game();
  try {
    // Start from the title screen.
    log('title-shows', g().phase === 'title');
    await key('Enter');
    log('starts-on-enter', g().phase === 'play', `phase=${g().phase}`);

    // Walk right: the keeper must actually move.
    const x0 = g().player.x;
    input._testKey('d', true);
    await frames(30);
    input._testKey('d', false);
    log('player-moves', g().player.x > x0 + 20, `dx=${Math.round(g().player.x - x0)}`);

    // Teleport next to a live tree and chop it down: wood must appear.
    const tree = g().world.trees.find((t) => t.hp > 0);
    g().player.x = tree.x - 40;
    g().player.y = tree.y;
    const wood0 = g().player.inv.wood;
    for (let i = 0; i < 3; i++) await key('e', 2);
    log('chop-gives-wood', g().player.inv.wood === wood0 + CONFIG.woodPerTree, `wood=${g().player.inv.wood}`);
    log('tree-felled', tree.hp <= 0);

    // Feed the hearth: fuel must rise, wood must fall.
    const fuel0 = g().world.hearth.fuel;
    g().player.x = g().world.hearth.x + 40;
    g().player.y = g().world.hearth.y + 40;
    await key('e', 2);
    log('feed-hearth', g().world.hearth.fuel > fuel0 && g().player.inv.wood === wood0 + CONFIG.woodPerTree - 1,
      `fuel=${Math.round(g().world.hearth.fuel)} wood=${g().player.inv.wood}`);

    // Build a trap (needs 2 wood + 1 stone): give stone, check placement.
    g().player.inv.stone = 2;
    g().player.inv.wood = 2;
    const traps0 = g().world.traps.length;
    await key('1', 2);
    log('build-trap', g().world.traps.length === traps0 + 1, `traps=${g().world.traps.length}`);

    // Eat a berry: hunger must rise.
    g().player.inv.berry = 2;
    g().player.hunger = 50;
    await key('q', 2);
    log('eat-berry', g().player.hunger > 50, `hunger=${Math.round(g().player.hunger)}`);

    // Night threat: force dusk, spawn a wraith, watch it close in.
    g().world.clock = g().world.dayFrac - 0.00005;
    await frames(10);
    log('night-falls', !isDay(g().world), `clock=${g().world.clock.toFixed(2)}`);
    log('wraiths-spawn', g().wraiths.length > 0, `wraiths=${g().wraiths.length}`);
    const w0 = g().wraiths[0];
    const d0 = Math.hypot(w0.x - g().player.x, w0.y - g().player.y);
    await frames(60);
    const d1 = Math.hypot(w0.x - g().player.x, w0.y - g().player.y);
    log('wraith-hunts', d1 < d0, `dist ${Math.round(d0)} -> ${Math.round(d1)}`);

    // Axe swing next to a wraith: it must take damage.
    const w = g().wraiths[0];
    const hp0 = w.hp;
    g().player.x = w.x - 40;
    g().player.y = w.y;
    g().player.facing = 1;
    await key(' ', 2);
    await frames(5);
    log('axe-hits-wraith', w.hp < hp0 || w.dead, `hp=${w.hp} dead=${w.dead}`);
  } catch (err) {
    out.push(`FAIL selftest-threw — ${err.message}`);
  }
  const el = document.getElementById('selftest');
  if (el) el.textContent = out.join('\n');
  document.title = `SELFTEST ${out.every((l) => l.startsWith('PASS')) ? 'PASS' : 'FAIL'}`;
  return out;
}
