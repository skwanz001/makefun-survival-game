// Drawing: the valley, the keeper, the wraiths, the fire, and the HUD —
// all canvas shapes, no image files. One palette: warm ember amber
// against cold ash blue, so the HUD reads as part of the same world.
import { CONFIG, BUILD_MENU } from './config.js';
import { dayProgress, hearthLightRadius, isDay, nightProgress } from './world.js';

// Palette.
const C = {
  groundDay: '#5d4a33',
  groundNight: '#1c1f2a',
  ash: '#2a2d38',
  ember: '#ff9d2e',
  emberHot: '#ffd166',
  emberWood: '#7a4a21',
  leaf: '#3f6b3a',
  berry: '#e5484d',
  stone: '#8b8fa3',
  trap: '#b8bcc9',
  wraith: '#0d0d14',
  wraithEye: '#b78cff',
  hudBg: 'rgba(12, 10, 16, 0.72)',
  hudText: '#f5ead6',
  hudDim: '#c9b896',
  hp: '#e5484d',
  hunger: '#ff9d2e',
  night: '#232a4a',
};

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Sky tint over the whole view: warm gold at noon, deep blue at midnight.
function skyTint(world, time) {
  if (isDay(world)) {
    const p = dayProgress(world);
    const warmth = 1 - Math.abs(p - 0.5) * 2; // 1 at noon, 0 at dawn/dusk
    return { r: Math.round(lerp(70, 255, warmth * 0.35)), g: Math.round(lerp(60, 190, warmth * 0.3)), b: Math.round(lerp(90, 110, warmth * 0.2)), a: 0.16 };
  }
  const p = nightProgress(world);
  const dark = 0.55 + p * 0.25;
  return { r: 16, g: 22, b: 52, a: dark * 0.55 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Darkness layer: drawn once per frame, holes cut where light falls.
  const dark = document.createElement('canvas');
  dark.width = CONFIG.viewW;
  dark.height = CONFIG.viewH;
  const dctx = dark.getContext('2d');

  function drawGround(world, cam, time) {
    const day = isDay(world);
    ctx.fillStyle = day ? C.groundDay : C.groundNight;
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    // Ash drifts.
    for (const a of world.ash) {
      const sx = a.x - cam.x;
      const sy = a.y - cam.y;
      if (sx < -80 || sx > CONFIG.viewW + 80 || sy < -80 || sy > CONFIG.viewH + 80) continue;
      ctx.fillStyle = 'rgba(20, 20, 28, 0.35)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, a.r, a.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Valley border: a ring of dark pines hems the playable valley in.
    ctx.strokeStyle = day ? '#3d2f1e' : '#10131f';
    ctx.lineWidth = 26;
    ctx.strokeRect(13 - cam.x, 13 - cam.y, CONFIG.worldW, CONFIG.worldH);
  }

  function drawNode(n, cam, time) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -90 || sx > CONFIG.viewW + 90 || sy < -90 || sy > CONFIG.viewH + 90) return;
    const sway = Math.sin(time * 1.2 + n.wobble) * 0.03;
    if (n.kind === 'tree') {
      if (n.hp <= 0) {
        // A stump: the tree is felled, its ember glow gone.
        ctx.fillStyle = '#4a3220';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 14 * n.size, 8 * n.size, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      const h = 62 * n.size;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sway);
      // Dead trunk, leaning slightly.
      ctx.strokeStyle = '#2e2013';
      ctx.lineWidth = 9 * n.size;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -h * 0.5, -2, -h);
      ctx.stroke();
      // Bare branches with ember tips — the valley's one living colour.
      ctx.strokeStyle = '#3a2a18';
      ctx.lineWidth = 4 * n.size;
      for (const [bx, by, ex, ey] of [[-2, -h * 0.6, -22, -h * 0.85], [-1, -h * 0.75, 20, -h * 0.95], [0, -h * 0.5, 18, -h * 0.6]]) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const glow = 0.5 + 0.5 * Math.sin(time * 2.4 + n.wobble);
        ctx.fillStyle = `rgba(255, ${140 + Math.round(glow * 60)}, 40, ${0.55 + glow * 0.45})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.5 * n.size, 0, Math.PI * 2);
        ctx.fill();
      }
      // Chop marks: the tree shows how many hits it has taken.
      if (n.hp < n.maxHp) {
        ctx.fillStyle = '#ffd166';
        for (let i = 0; i < n.maxHp - n.hp; i++) {
          ctx.fillRect(-8 + i * 6, -14 - i * 2, 4, 4);
        }
      }
      ctx.restore();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = C.stone;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 16 * n.size, 11 * n.size, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(sx - 4, sy - 4, 7 * n.size, 4 * n.size, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Berry bush: dark leaves, bright red berries while stocked.
      ctx.fillStyle = C.leaf;
      ctx.beginPath();
      ctx.arc(sx - 8, sy - 4, 12 * n.size, 0, Math.PI * 2);
      ctx.arc(sx + 8, sy - 2, 13 * n.size, 0, Math.PI * 2);
      ctx.arc(sx, sy - 10, 12 * n.size, 0, Math.PI * 2);
      ctx.fill();
      if (n.berries > 0) {
        ctx.fillStyle = C.berry;
        for (let i = 0; i < n.berries; i++) {
          const bx = sx - 10 + i * 10;
          const by = sy - 6 + (i % 2) * 6;
          ctx.beginPath();
          ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawHearth(world, cam, time) {
    const h = world.hearth;
    const sx = h.x - cam.x;
    const sy = h.y - cam.y;
    // Stone ring.
    ctx.fillStyle = '#6f7488';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 26, sy + Math.sin(a) * 20, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const fuel = h.fuel / CONFIG.hearthFuelMax;
    if (fuel > 0) {
      // Flame: three layered tongues, flickering.
      const flick = Math.sin(time * 9) * 2 + Math.sin(time * 17) * 1.2;
      const fh = (14 + fuel * 26) * (1 + flick * 0.02);
      const flame = (w, hh, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - w, sy + 4);
        ctx.quadraticCurveTo(sx - w * 0.4, sy - hh * 0.7, sx + flick * 0.4, sy - hh);
        ctx.quadraticCurveTo(sx + w * 0.4, sy - hh * 0.7, sx + w, sy + 4);
        ctx.closePath();
        ctx.fill();
      };
      flame(16, fh, 'rgba(255, 120, 20, 0.85)');
      flame(10, fh * 0.7, 'rgba(255, 180, 60, 0.9)');
      flame(5, fh * 0.45, C.emberHot);
      // Glow.
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, hearthLightRadius(world) * 0.9);
      g.addColorStop(0, 'rgba(255, 160, 50, 0.28)');
      g.addColorStop(1, 'rgba(255, 160, 50, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 260, sy - 260, 520, 520);
    } else {
      // Cold hearth: grey ash and a wisp of smoke.
      ctx.fillStyle = '#3a3a40';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fuel pips under the hearth so the player reads it at a glance.
    ctx.fillStyle = C.hudBg;
    ctx.fillRect(sx - 30, sy + 34, 60, 8);
    ctx.fillStyle = fuel > 0.25 ? C.ember : C.hp;
    ctx.fillRect(sx - 29, sy + 35, 58 * fuel, 6);
  }

  function drawTrap(t, cam, time) {
    const sx = t.x - cam.x;
    const sy = t.y - cam.y;
    ctx.strokeStyle = C.trap;
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 10, sy + 8);
      ctx.lineTo(sx + i * 10, sy - 12 - (i === 0 ? 4 : 0));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(184,188,201,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 8, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTorch(t, cam, time) {
    const sx = t.x - cam.x;
    const sy = t.y - cam.y;
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 10);
    ctx.lineTo(sx, sy - 8);
    ctx.stroke();
    const flick = Math.sin(time * 11 + t.x) * 1.5;
    ctx.fillStyle = C.emberHot;
    ctx.beginPath();
    ctx.ellipse(sx + flick * 0.3, sy - 14, 5, 8 + flick * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(sx, sy - 10, 2, sx, sy - 10, CONFIG.torchLightRadius * 0.8);
    g.addColorStop(0, 'rgba(255, 170, 60, 0.22)');
    g.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 120, sy - 130, 240, 240);
  }

  function drawPlayer(p, cam, time) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    const blink = p.hurtCd > 0 && Math.floor(time * 14) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 13, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak: the keeper's hooded silhouette.
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 0.8;
    ctx.fillStyle = '#7a5c2e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22 + bob);
    ctx.quadraticCurveTo(sx - 13, sy + 12, sx - 9, sy + 13);
    ctx.lineTo(sx + 9, sy + 13);
    ctx.quadraticCurveTo(sx + 13, sy + 12, sx, sy - 22 + bob);
    ctx.closePath();
    ctx.fill();
    // Hood + face in shadow, two ember eyes.
    ctx.fillStyle = '#5d451f';
    ctx.beginPath();
    ctx.arc(sx, sy - 20 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1208';
    ctx.beginPath();
    ctx.arc(sx + p.facing * 2, sy - 20 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.emberHot;
    ctx.fillRect(sx + p.facing * 2 - 3, sy - 22 + bob, 2, 2);
    ctx.fillRect(sx + p.facing * 2 + 2, sy - 22 + bob, 2, 2);
    // Lantern in the off hand: the keeper's own small light.
    ctx.fillStyle = '#2e2013';
    ctx.fillRect(sx - p.facing * 14, sy - 6 + bob, 3, 8);
    ctx.fillStyle = C.emberHot;
    ctx.beginPath();
    ctx.arc(sx - p.facing * 14, sy - 8 + bob, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Axe swing arc while swinging.
    if (p.swing > 0) {
      const prog = 1 - p.swing / 0.28;
      const a0 = -1.2 + prog * 2.4;
      ctx.strokeStyle = 'rgba(255, 220, 140, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx + p.facing * 10, sy - 4, 34, p.facing > 0 ? a0 - 0.9 : Math.PI - a0 - 0.9, p.facing > 0 ? a0 + 0.9 : Math.PI - a0 + 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawWraith(w, cam, time) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    const wob = Math.sin(time * 3 + w.phase) * 3;
    // Smoky body: a dark blob with a torn edge.
    ctx.fillStyle = C.wraith;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy + 12);
    ctx.quadraticCurveTo(sx - 18, sy - 10 + wob, sx - 6, sy - 16);
    ctx.quadraticCurveTo(sx + 4, sy - 22 + wob, sx + 12, sy - 12);
    ctx.quadraticCurveTo(sx + 18, sy + 2, sx + 12, sy + 12);
    ctx.quadraticCurveTo(sx, sy + 18 + wob, sx - 14, sy + 12);
    ctx.closePath();
    ctx.fill();
    // Two violet eyes, the only colour on it — plus a violet rim and aura
    // so the threat reads even in the dark, at a glance, when shrunk.
    ctx.strokeStyle = 'rgba(150, 110, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = C.wraithEye;
    ctx.beginPath();
    ctx.arc(sx - 5, sy - 8 + wob * 0.4, 3.4, 0, Math.PI * 2);
    ctx.arc(sx + 5, sy - 8 + wob * 0.4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Faint violet aura so it reads in the dark.
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 54);
    g.addColorStop(0, 'rgba(150, 110, 255, 0.32)');
    g.addColorStop(1, 'rgba(150, 110, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 54, sy - 54, 108, 108);
  }

  function drawParticles(particles, cam) {
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // Night darkness: a full-screen dark layer with light holes cut out.
  function drawDarkness(world, player, cam) {
    if (isDay(world)) return;
    dctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    dctx.fillStyle = 'rgba(8, 10, 26, 0.82)';
    dctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    hole(world.hearth.x - cam.x, world.hearth.y - cam.y, hearthLightRadius(world));
    for (const t of world.torches) hole(t.x - cam.x, t.y - cam.y, CONFIG.torchLightRadius);
    hole(player.x - cam.x, player.y - cam.y, 70); // the lantern's small circle
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  }

  // --- HUD -------------------------------------------------------------------

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = C.hudBg;
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(game, time) {
    const { world, player } = game;
    ctx.textBaseline = 'alphabetic';
    // Top-left: health and hunger.
    bar(16, 16, 210, 18, player.health / CONFIG.playerMaxHealth, C.hp, `❤ ${Math.ceil(player.health)}`);
    bar(16, 46, 210, 18, player.hunger / CONFIG.playerMaxHunger, C.hunger, `🍖 ${Math.ceil(player.hunger)}`);
    if (player.hunger <= 0) {
      ctx.fillStyle = C.hp;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('LAPAR! Makan beri (Q)', 16, 82);
    }
    // Top-center: day and the sun/moon clock. The box is wide enough that
    // the end glyphs sit inside it, never clipped at its edge.
    const day = isDay(world);
    ctx.fillStyle = C.hudBg;
    ctx.fillRect(CONFIG.viewW / 2 - 160, 12, 320, 44);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HARI ${world.day} — ${day ? 'SIANG' : 'MALAM'}`, CONFIG.viewW / 2, 32);
    // Clock arc: a sun dot travelling the arc by day, a moon by night.
    const prog = day ? dayProgress(world) : nightProgress(world);
    const ax = CONFIG.viewW / 2 - 120;
    const aw = 240;
    ctx.strokeStyle = C.hudDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, 50);
    ctx.lineTo(ax + aw, 50);
    ctx.stroke();
    const cx = ax + aw * prog;
    ctx.fillStyle = day ? C.emberHot : '#cdd6ff';
    ctx.beginPath();
    ctx.arc(cx, 50, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.hudDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(day ? '☀' : '☾', ax - 14, 54);
    ctx.fillText(day ? '☾' : '☀', ax + aw + 14, 54);
    // Top-right: nights survived and wraiths slain.
    ctx.textAlign = 'right';
    ctx.fillStyle = C.hudBg;
    ctx.fillRect(CONFIG.viewW - 226, 12, 210, 44);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Malam dilewati: ${game.nightsSurvived}/${CONFIG.nightsToWin}`, CONFIG.viewW - 26, 31);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = C.hudDim;
    ctx.fillText(`Wraith dikalahkan: ${game.wraithsSlain}`, CONFIG.viewW - 26, 49);
    // Bottom-left: inventory slots.
    const inv = player.inv;
    const slots = [
      ['🪵', inv.wood, 'Kayu'],
      ['🪨', inv.stone, 'Batu'],
      ['🫐', inv.berry, 'Beri'],
    ];
    slots.forEach(([icon, n, name], i) => {
      const x = 16 + i * 92;
      const y = CONFIG.viewH - 64;
      ctx.fillStyle = C.hudBg;
      ctx.fillRect(x, y, 84, 48);
      ctx.fillStyle = C.hudText;
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(icon, x + 8, y + 30);
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(String(n), x + 38, y + 30);
      ctx.fillStyle = C.hudDim;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(name, x + 8, y + 44);
    });
    // Bottom-right: build menu. Boxes are wide enough for the full label.
    BUILD_MENU.forEach((item, i) => {
      const y = CONFIG.viewH - 64;
      const bx = CONFIG.viewW - 16 - (BUILD_MENU.length - i) * 112;
      ctx.fillStyle = C.hudBg;
      ctx.fillRect(bx, y, 104, 48);
      ctx.fillStyle = C.hudText;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`[${item.key}] ${item.name}`, bx + 52, y + 20);
      ctx.fillStyle = C.hudDim;
      ctx.font = '11px system-ui, sans-serif';
      const cost = item.id === 'cook'
        ? '1 beri'
        : `${item.cost.wood} kayu${item.cost.stone ? ` + ${item.cost.stone} batu` : ''}`;
      ctx.fillText(cost, bx + 52, y + 38);
    });
    // Bottom-center: the context prompt — what the nearest thing offers.
    if (game.prompt) {
      ctx.font = 'bold 16px system-ui, sans-serif';
      const w = ctx.measureText(game.prompt).width + 28;
      ctx.fillStyle = C.hudBg;
      ctx.fillRect(CONFIG.viewW / 2 - w / 2, CONFIG.viewH - 118, w, 34);
      ctx.fillStyle = C.emberHot;
      ctx.textAlign = 'center';
      ctx.fillText(game.prompt, CONFIG.viewW / 2, CONFIG.viewH - 95);
    }
    // Floating toast (pickup / craft feedback), fading.
    if (game.toast && game.toastT > 0) {
      ctx.globalAlpha = clamp(game.toastT / 0.5, 0, 1);
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = C.emberHot;
      ctx.fillText(game.toast, CONFIG.viewW / 2, 96);
      ctx.globalAlpha = 1;
    }
    // Fire warning when the hearth is dying.
    if (world.hearth.fuel < 20 && world.hearth.fuel > 0) {
      ctx.fillStyle = C.hp;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ API PERAPIAN HAMPIR PADAM — beri kayu (E di dekat api)', CONFIG.viewW / 2, 120);
    }
    if (world.hearth.fuel <= 0) {
      ctx.fillStyle = C.hp;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ API PADAM! Wraith bisa masuk — nyalakan lagi dengan kayu', CONFIG.viewW / 2, 120);
    }
  }

  function drawTitle(game) {
    ctx.fillStyle = 'rgba(8, 8, 14, 0.78)';
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.emberHot;
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('EMBERHOLD', CONFIG.viewW / 2, 240);
    ctx.fillStyle = C.hudText;
    ctx.font = '24px Georgia, serif';
    ctx.fillText('Penjaga Api Terakhir', CONFIG.viewW / 2, 282);
    ctx.fillStyle = C.hudDim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Lembah abu. Tiga malam. Satu api yang tak boleh padam.', CONFIG.viewW / 2, 330);
    ctx.fillStyle = C.hudText;
    ctx.font = '16px system-ui, sans-serif';
    const lines = [
      'WASD / Panah — bergerak      E — tebang / ambil / beri kayu ke api',
      'Spasi — ayunkan kapak      Q — makan beri      1/2/3 — bangun',
      'Siang: kumpulkan kayu, batu, beri. Malam: wraith datang —',
      'bertahanlah dalam cahaya api. Bertahan 3 malam untuk menang.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 400 + i * 26));
    ctx.fillStyle = C.emberHot;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER atau klik untuk mulai', CONFIG.viewW / 2, 560);
  }

  function drawEnd(game, won) {
    ctx.fillStyle = won ? 'rgba(20, 16, 6, 0.82)' : 'rgba(10, 6, 10, 0.85)';
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? C.emberHot : C.hp;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText(won ? 'FAJAR HARI KEEMPAT' : 'API PADAM…', CONFIG.viewW / 2, 250);
    ctx.fillStyle = C.hudText;
    ctx.font = '22px Georgia, serif';
    ctx.fillText(
      won ? 'Kamu bertahan. Lembah abu punya penjaganya lagi.' : 'Kegelapan menelan lembah. Perapian menunggu penjaga baru.',
      CONFIG.viewW / 2, 300,
    );
    ctx.fillStyle = C.hudDim;
    ctx.font = '18px system-ui, sans-serif';
    const s = game.stats;
    ctx.fillText(`Malam dilewati: ${s.nights}   •   Wraith dikalahkan: ${s.slain}   •   Kayu dikumpulkan: ${s.wood}`, CONFIG.viewW / 2, 360);
    ctx.fillText(`Skor: ${s.score}`, CONFIG.viewW / 2, 392);
    ctx.fillStyle = C.emberHot;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Tekan R untuk main lagi', CONFIG.viewW / 2, 470);
  }

  return {
    draw(game, time) {
      const { world, player } = game;
      const cam = game.camera;
      drawGround(world, cam, time);
      for (const n of world.trees) drawNode(n, cam, time);
      for (const n of world.rocks) drawNode(n, cam, time);
      for (const n of world.bushes) drawNode(n, cam, time);
      drawHearth(world, cam, time);
      for (const t of world.traps) drawTrap(t, cam, time);
      for (const t of world.torches) drawTorch(t, cam, time);
      for (const w of game.wraiths) drawWraith(w, cam, time);
      drawPlayer(player, cam, time);
      drawParticles(game.particles, cam);
      // Ember motes drifting across the view.
      ctx.fillStyle = 'rgba(255, 170, 60, 0.5)';
      for (const m of world.motes) {
        const sx = m.x - cam.x;
        const sy = ((m.y - time * m.speed) % CONFIG.worldH + CONFIG.worldH) % CONFIG.worldH - cam.y;
        if (sx < 0 || sx > CONFIG.viewW || sy < 0 || sy > CONFIG.viewH) continue;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 2 + m.phase);
        ctx.fillRect(sx, sy, m.r, m.r);
      }
      ctx.globalAlpha = 1;
      // Sky tint, then night darkness with light holes.
      const tint = skyTint(world, time);
      ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${tint.a})`;
      ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
      drawDarkness(world, player, cam);
      drawHud(game, time);
      if (game.phase === 'title') drawTitle(game);
      if (game.phase === 'over') drawEnd(game, game.won);
    },
  };
}
