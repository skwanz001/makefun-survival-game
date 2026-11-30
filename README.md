[![Make the best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/skwanz001/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/skwanz001/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# EMBERHOLD — Penjaga Api Terakhir

A complete, original survival game for the make.fun bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).
It runs offline in a desktop browser from static files, played with keyboard
and mouse. No libraries, no network requests, no copied art or names.

## The game

You are the last hearth-keeper of an ash valley. Three nights stand between
you and dawn — and one fire that must never go out.

- **Day:** gather emberwood (chop dead trees), stone, and fire berries.
- **Build:** spike traps, torches, and cook berries at the hearth.
- **Night:** ash wraiths hunt from the dark. They cannot cross lit ground,
  so the hearth's firelight is your wall — feed it wood, or it dies and
  the dark comes in.
- **Survive 3 nights** to win. Health, hunger, a small inventory, a
  day/night clock, and a threat on screen, all in the game itself.

## Controls

- **WASD / Arrow keys** — move
- **E** — chop / gather / feed wood to the hearth
- **Space** — swing the axe
- **Q** — eat a berry · **1** — spike trap · **2** — torch · **3** — cook a berry
- **M** — mute · **R** — restart after the end screen

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the playable game (`index.html` + ES modules under `src/`,
  one file per job: `config`, `random`, `world`, `input`, `entities`,
  `crafting`, `audio`, `render`, `main`, `shots`)
- `screenshots/` — 4 real renders of the game's own code (start, play, night, victory)
- `main.ts` — the hand-in program (Node 22 stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the queries that reproduce each screenshot

## License

MIT — see [LICENSE](LICENSE).
