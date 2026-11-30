// EMBERHOLD — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request):
// a survival game where the keeper of the last hearth gathers wood, stone
// and berries by day, builds traps and torches, and holds the ash wraiths
// back with firelight for three nights.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError } from './vendor/makefun-game.ts';

const here = new URL('.', import.meta.url).pathname;
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(`${here}game`, `${out}/game`, { recursive: true });
mkdirSync(`${out}/screenshots`, { recursive: true });
if (existsSync(`${here}screenshots`)) {
  cpSync(`${here}screenshots`, `${out}/screenshots`, { recursive: true });
}

// The scorer's own caps, from the kit: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993 files
// and 48 MiB, and no path under game/ over 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(`${out}/dossier.json`, buildDossier(out, caps));
  console.log('main.ts: dossier.json written');
  // A short local summary, so a run outside the grader shows what went in.
  const shots = readdirSync(`${out}/screenshots`).filter((n) => !n.startsWith('.'));
  let gameFiles = 0;
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}/${e.name}`);
      else gameFiles += 1;
    }
  };
  walk(`${out}/game`);
  const shotSizes = shots.map((n) => `${n} ${statSync(`${out}/screenshots/${n}`).size} bytes`).join(', ');
  console.log(`main.ts: game/ holds ${gameFiles} files; screenshots: ${shotSizes}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
