// EMBERHOLD — tuning constants. One place for every number that shapes
// how the game feels, so balancing is a one-file change, not a hunt.
export const CONFIG = {
  // Canvas the game draws at (CSS scales it to the window).
  viewW: 1280,
  viewH: 720,
  // The valley the player walks in.
  worldW: 2600,
  worldH: 1800,

  // Player.
  playerSpeed: 185, // px per second
  playerRadius: 14,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  hungerDrainPerSec: 0.55, // ~3 minutes of play before starving
  starveDamagePerSec: 4, // health lost while hunger is empty
  axeDamage: 1, // wraith hits to kill (wraith hp is 2, axe swings twice)
  axeRange: 62,
  axeArc: 1.9, // radians of swing in front of the player

  // Day / night rhythm. A full day is dayLength + nightLength seconds.
  dayLength: 75,
  nightLength: 55,
  nightsToWin: 3, // survive this many nights, dawn of the next day wins

  // The hearth: the one fire that keeps the dark back.
  hearthFuelMax: 100,
  hearthBurnPerSec: 1.1, // ~90 seconds of light per full tank
  hearthFuelPerWood: 30, // fuel gained by feeding one wood
  hearthLightBase: 110, // light radius at zero fuel
  hearthLightPerFuel: 1.7, // extra radius per fuel point

  // Gathering.
  treeChops: 3, // axe hits to fell a dead ember tree
  woodPerTree: 3,
  stonePerRock: 2,
  berriesPerBush: 2,
  gatherRange: 58,

  // Eating.
  berryHunger: 25, // raw berry, eaten anywhere
  cookedHunger: 45, // berry cooked at the hearth
  cookRange: 90, // must stand this close to the hearth to cook

  // Building (costs are [wood, stone]).
  trapCost: { wood: 2, stone: 1 },
  trapKills: 2, // wraiths one trap stops before it breaks
  trapRadius: 26,
  torchCost: { wood: 1, stone: 0 },
  torchLightRadius: 110,
  torchLifeSec: 45, // a lit torch burns out

  // Wraiths: the ash creatures that hunt at night.
  wraithHp: 2,
  wraithBaseSpeed: 58,
  wraithSpeedPerNight: 7,
  wraithTouchDamage: 12,
  wraithTouchCooldownSec: 0.9,
  wraithsPerNight: (night) => 2 + night, // night 1 brings 3
  wraithSpawnEdge: 80, // how far outside the view they appear

  // World dressing, counts per world.
  treeCount: 46,
  rockCount: 22,
  bushCount: 20,
  ashPatchCount: 60,
};

// Costs shown in the build menu, in the order the keys 1/2/3 pick them.
export const BUILD_MENU = [
  { key: '1', id: 'trap', name: 'Jebakan', cost: CONFIG.trapCost, hint: 'Bunuh wraith yang menginjaknya' },
  { key: '2', id: 'torch', name: 'Obor', cost: CONFIG.torchCost, hint: 'Cahaya kecil yang dibawa-bawa' },
  { key: '3', id: 'cook', name: 'Masak Beri', cost: { wood: 0, stone: 0 }, hint: 'Butuh 1 beri, dekat perapian' },
];
