// The star system and everything that happens in it: planets are generated from the
// seed, the ship flies by the rules in ship.js, and scanning, landing, harvesting,
// upgrades and the mission clock all live here. The renderer only paints this state.

import {
  CARGO,
  LOG_LINES,
  MISSION_SECONDS,
  NAME_HEAD,
  NAME_TAIL,
  PLANET_TYPES,
  RING_ORBITS,
  RING_UNLOCK,
  SCANNER,
  SCORE,
  SHIP,
  SYSTEM_RADIUS,
  UPGRADES,
  costFor,
} from './config.js';
import { createRandom } from './random.js';
import { createShip, distanceTo, shipSpeed, steerShip } from './ship.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_HARVEST = 4;
export const EVENT_UPGRADE = 8;
export const EVENT_OVER = 16;
export const EVENT_UNLOCK = 32;
export const EVENT_WARN = 64;

/** Ring sizes: three charted worlds, three mid-ring, three far-ring. */
const RING_COUNTS = [3, 3, 3];
/** A hazard of 3 trims the harvest by this much; hazard 2 trims half as much. */
const HAZARD_TAX = [0, 0, 0.12, 0.25];

/** Pick a unique procedural name from the seeded random source. */
function makeName(random, used) {
  for (let tries = 0; tries < 40; tries += 1) {
    const name = random.pick(NAME_HEAD) + random.pick(NAME_TAIL) + '星';
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const name = random.pick(NAME_HEAD) + '未名' + used.size + '星';
  used.add(name);
  return name;
}

/** Surface marks for one planet, so each world reads as a place, not a disc. */
function makeSurface(random, type, radius) {
  const marks = [];
  const def = PLANET_TYPES[type];
  if (def.bands) {
    for (let i = 0; i < 5; i += 1) {
      marks.push({ band: true, y: random.range(-0.8, 0.8), w: random.range(0.12, 0.3), shade: random.pick([0.85, 1.15, 0.7]) });
    }
    return marks;
  }
  const count = type === 'relic' ? 3 : random.int(4, 8);
  for (let i = 0; i < count; i += 1) {
    const a = random.range(0, Math.PI * 2);
    const d = random.range(0, radius * 0.55);
    marks.push({
      dx: Math.cos(a) * d,
      dy: Math.sin(a) * d,
      r: random.range(radius * 0.08, radius * 0.22),
      shade: random.pick([0.7, 0.8, 1.25]),
      ring: type === 'relic',
    });
  }
  return marks;
}

/** Build the nine worlds of one expedition from the seed. */
function buildPlanets(random) {
  const used = new Set();
  const planets = [];
  const typeKeys = Object.keys(PLANET_TYPES);
  let id = 0;
  for (let ring = 0; ring < 3; ring += 1) {
    for (let slot = 0; slot < RING_COUNTS[ring]; slot += 1) {
      const [lo, hi] = RING_ORBITS[ring];
      // Spread the ring's worlds evenly around the sun, with a seeded wobble.
      const angle = ((slot + random.range(-0.3, 0.3)) / RING_COUNTS[ring]) * Math.PI * 2 + ring * 0.9;
      const orbit = random.range(lo, hi);
      let type = random.pick(typeKeys);
      // The expedition must always have a way to refuel: force a gas giant and an
      // ice world into the charted and mid rings.
      if (ring === 0 && slot === 1) type = 'gas';
      if (ring === 1 && slot === 0) type = 'ice';
      const def = PLANET_TYPES[type];
      const radius = type === 'gas' ? random.range(40, 52) : random.range(20, 38);
      const ore = def.ore[0] === def.ore[1] ? def.ore[0] : random.int(def.ore[0], def.ore[1]);
      const data = random.int(def.data[0], def.data[1]);
      const fuel = random.int(def.fuel[0], def.fuel[1]);
      planets.push({
        id: id++,
        name: makeName(random, used),
        type,
        label: def.label,
        ring,
        orbit,
        angle,
        omega: random.range(0.004, 0.011) * (random.chance(0.5) ? 1 : -1),
        radius,
        ore,
        data,
        fuel,
        hazard: def.hazard,
        surface: makeSurface(random, type, radius),
        scanned: false,
        harvested: false,
        locked: ring !== 0,
      });
    }
  }
  return planets;
}

/** Background stars and nebula blobs, fixed in world space. */
function buildBackdrop(random) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    const a = random.range(0, Math.PI * 2);
    const d = Math.sqrt(random.next()) * (SYSTEM_RADIUS + 700);
    stars.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: random.range(0.5, 1.9),
      tw: random.range(0, Math.PI * 2),
      layer: random.int(0, 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    const a = random.range(0, Math.PI * 2);
    const d = random.range(500, SYSTEM_RADIUS);
    nebulae.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: random.range(260, 620),
      hue: random.pick(['purple', 'teal', 'rose']),
    });
  }
  return { stars, nebulae };
}

export function createWorld(seed) {
  const world = {
    seed,
    state: null,
  };
  world.reset = () => {
    const random = createRandom(seed);
    const planets = buildPlanets(random);
    const backdrop = buildBackdrop(random);
    // Park the ship beside the first charted world, nose toward it.
    const home = planets[0];
    const hx = Math.cos(home.angle) * home.orbit;
    const hy = Math.sin(home.angle) * home.orbit;
    const sx = hx + home.radius + 190;
    const sy = hy + 60;
    world.state = {
      elapsed: 0,
      timeLeft: MISSION_SECONDS,
      ship: createShip(sx, sy, Math.atan2(hy - sy, hx - sx)),
      cargo: { ore: 0, data: 0 },
      upgrades: { cargo: 0, engine: 0, scanner: 0 },
      planets,
      backdrop,
      log: [],
      particles: [],
      discoveries: 0,
      scannedCount: 0,
      harvestedCount: 0,
      over: false,
      overReason: null,
      score: 0,
      scanning: null,
      landing: null,
      strandedTimer: 0,
      fuelWarned: false,
      message: '',
      messageTimer: 0,
      unlockedRing: 0,
      stats: { scans: 0, landings: 0, upgrades: 0 },
    };
    addLog(world.state, '远航开始。扫描附近的行星，规划你的航线。');
  };
  /** Advance the world one fixed step; see stepWorld for the rules. */
  world.step = (dt, ctrl, ambient) => stepWorld(world, dt, ctrl, ambient);
  world.reset();
  return world;
}

/** A log line, stamped with the mission clock. */
export function addLog(state, text) {
  const m = Math.floor(state.elapsed / 60);
  const s = Math.floor(state.elapsed % 60);
  const stamp = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  state.log.push({ time: stamp, text });
  if (state.log.length > 40) state.log.shift();
}

/** Ore + data currently in the hold. */
export function cargoUsed(state) {
  return state.cargo.ore + state.cargo.data;
}

export function cargoCapacity(state) {
  return CARGO.base + CARGO.perLevel * state.upgrades.cargo;
}

export function cargoFree(state) {
  return Math.max(0, cargoCapacity(state) - cargoUsed(state));
}

export function scannerRange(state) {
  return SCANNER.range + SCANNER.rangePerLevel * state.upgrades.scanner;
}

export function scanSeconds(state) {
  return SCANNER.seconds * Math.pow(SCANNER.timePerLevel, state.upgrades.scanner);
}

/** Live score: resources, discoveries and upgrades, plus fuel left at the end. */
export function computeScore(state) {
  let score = state.cargo.ore * SCORE.ore
    + state.cargo.data * SCORE.data
    + state.discoveries * SCORE.discovery
    + (state.upgrades.cargo + state.upgrades.engine + state.upgrades.scanner) * SCORE.upgradeLevel;
  if (state.over) score += Math.round(state.ship.fuel) * SCORE.fuelLeft;
  return score;
}

function planetPosition(planet) {
  return { x: Math.cos(planet.angle) * planet.orbit, y: Math.sin(planet.angle) * planet.orbit };
}

function spawnExhaust(state) {
  const ship = state.ship;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    state.particles.push({
      x: ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
      vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 40 - ship.vx * 0.2,
      vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 40 - ship.vy * 0.2,
      life: 0.5,
      maxLife: 0.5,
      size: 3.5,
      color: '#ffb347',
    });
  }
}

function spawnSparkles(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 90;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.7,
      maxLife: 0.7,
      size: 2.5 + Math.random() * 2,
      color,
    });
  }
}

function updateParticles(state, dt) {
  const parts = state.particles;
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 0.6 * dt;
    p.vy *= 1 - 0.6 * dt;
  }
  if (parts.length > 400) parts.splice(0, parts.length - 400);
}

function tryUnlock(state) {
  let events = EVENT_NONE;
  for (let ring = 1; ring <= 2; ring += 1) {
    if (state.unlockedRing < ring && state.discoveries >= RING_UNLOCK[ring]) {
      state.unlockedRing = ring;
      for (const p of state.planets) if (p.ring === ring) p.locked = false;
      addLog(state, ring === 1
        ? '星图更新：中环星区已解锁，新的世界在等你。'
        : '星图更新：外环星区已解锁，未知的深空向你敞开。');
      events |= EVENT_UNLOCK;
    }
  }
  return events;
}

function finishScan(state, planet) {
  planet.scanned = true;
  state.scanning = null;
  state.discoveries += 1;
  state.scannedCount += 1;
  state.stats.scans += 1;
  const p = planetPosition(planet);
  spawnSparkles(state, p.x, p.y, '#7fd4ff', 14);
  addLog(state, `扫描完成：${planet.name}（${planet.label}）——矿石 ${planet.ore} · 数据 ${planet.data}`
    + (planet.fuel > 0 ? ` · 燃料 ${planet.fuel}` : '')
    + (planet.hazard >= 3 ? ' · 高危！' : planet.hazard === 2 ? ' · 有风险' : ''));
  return EVENT_SCAN | tryUnlock(state);
}

function finishLanding(state, planet) {
  const p = planetPosition(planet);
  const tax = HAZARD_TAX[planet.hazard];
  let tookOre = 0;
  let tookData = 0;
  let free = cargoFree(state);
  if (free > 0 && planet.ore > 0) {
    tookOre = Math.min(planet.ore, free);
    planet.ore -= tookOre;
    free -= tookOre;
  }
  if (free > 0 && planet.data > 0) {
    tookData = Math.min(planet.data, free);
    planet.data -= tookData;
    free -= tookData;
  }
  // Hazardous worlds keep some of their yield: the crew works slower there.
  if (tax > 0) {
    const lostOre = Math.floor(tookOre * tax);
    const lostData = Math.floor(tookData * tax);
    tookOre -= lostOre;
    tookData -= lostData;
    planet.ore += lostOre;
    planet.data += lostData;
  }
  state.cargo.ore += tookOre;
  state.cargo.data += tookData;
  let refuel = 0;
  if (planet.fuel > 0) {
    refuel = Math.min(planet.fuel, SHIP.startFuel - state.ship.fuel);
    state.ship.fuel += refuel;
    planet.fuel = 0;
  }
  const emptied = planet.ore === 0 && planet.data === 0;
  if (emptied && !planet.harvested) {
    planet.harvested = true;
    state.harvestedCount += 1;
  }
  state.landing = null;
  state.stats.landings += 1;
  spawnSparkles(state, p.x, p.y, '#f2c94c', 18);
  // Push off the surface with the planet's own motion.
  const tangent = planet.angle + Math.PI / 2;
  const tSpeed = planet.omega * planet.orbit;
  state.ship.vx = Math.cos(tangent) * tSpeed + Math.cos(planet.angle) * 34;
  state.ship.vy = Math.sin(tangent) * tSpeed + Math.sin(planet.angle) * 34;
  if (cargoFree(state) === 0 && !emptied) {
    addLog(state, `登陆 ${planet.name}：货舱已满，只带走了矿石 ${tookOre} · 数据 ${tookData}。`);
  } else if (tookOre + tookData === 0 && refuel === 0) {
    addLog(state, `登陆 ${planet.name}：这里已经被采空了。`);
  } else {
    addLog(state, `登陆 ${planet.name}：采集矿石 ${tookOre} · 数据 ${tookData}`
      + (refuel > 0 ? ` · 补给燃料 +${Math.round(refuel)}` : '')
      + (tax > 0 ? '（高危环境损耗了一部分）' : ''));
  }
  return EVENT_LAND | EVENT_HARVEST;
}

function buyUpgrade(state, kind) {
  const def = UPGRADES[kind];
  const level = state.upgrades[kind];
  if (level >= def.max) {
    state.message = `${def.name}已升至满级`;
    state.messageTimer = 1.6;
    return EVENT_NONE;
  }
  const cost = costFor(kind, level);
  if (state.cargo.ore < cost.ore || state.cargo.data < cost.data) {
    state.message = `${def.name}升级需要矿石 ${cost.ore} · 数据 ${cost.data}`;
    state.messageTimer = 1.8;
    return EVENT_WARN;
  }
  state.cargo.ore -= cost.ore;
  state.cargo.data -= cost.data;
  state.upgrades[kind] = level + 1;
  state.stats.upgrades += 1;
  addLog(state, `${def.name}升至 ${level + 1} 级。`);
  return EVENT_UPGRADE;
}

/**
 * Advance the world one fixed step. `ctrl` is { thrust, turn, scan, land, upgrade }
 * where scan/land/upgrade are edge-triggered (true only on the frame they fire).
 * `ambient` runs the title-screen drift: planets orbit, the ship idles, nothing scores.
 * Returns an event bitmask for sound and announcements.
 */
export function stepWorld(world, dt, ctrl, ambient) {
  const state = world.state;
  let events = EVENT_NONE;
  for (const planet of state.planets) planet.angle += planet.omega * dt;
  updateParticles(state, dt);
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }
  if (ambient) {
    state.ship.angle += 0.12 * dt;
    return EVENT_NONE;
  }
  if (state.over) {
    state.score = computeScore(state);
    return EVENT_NONE;
  }

  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.over = true;
    state.overReason = 'complete';
    state.score = computeScore(state);
    addLog(state, '任务时间到，远航结束。');
    return EVENT_OVER;
  }

  const ship = state.ship;

  // A scan in progress locks the ship while the dish sweeps.
  if (state.scanning) {
    const job = state.scanning;
    job.progress += dt / scanSeconds(state);
    if (job.progress >= 1) events |= finishScan(state, job.planet);
  } else if (state.landing) {
    const job = state.landing;
    job.progress += dt / SHIP.harvestSeconds;
    const p = planetPosition(job.planet);
    const a = job.planet.angle + job.surfaceAngle;
    ship.x = p.x + Math.cos(a) * (job.planet.radius + 12);
    ship.y = p.y + Math.sin(a) * (job.planet.radius + 12);
    ship.angle = a + Math.PI / 2;
    if (Math.random() < 0.3) spawnSparkles(state, ship.x, ship.y, '#f2c94c', 1);
    if (job.progress >= 1) events |= finishLanding(state, job.planet);
  } else {
    // Fly.
    steerShip(ship, ctrl, dt, state.upgrades.engine);
    if (ship.thrusting) spawnExhaust(state);

    // Scan: nearest unscanned, unlocked world inside the dish's reach.
    if (ctrl.scan) {
      let best = null;
      let bestD = Infinity;
      for (const planet of state.planets) {
        if (planet.locked || planet.scanned) continue;
        const p = planetPosition(planet);
        const d = distanceTo(ship, p.x, p.y) - planet.radius;
        if (d <= scannerRange(state) && d < bestD) {
          best = planet;
          bestD = d;
        }
      }
      if (best) {
        state.scanning = { planet: best, progress: 0 };
        ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
        addLog(state, `开始扫描 ${best.name}……`);
      } else {
        state.message = '附近没有可扫描的未探明行星（靠近一点，或升级扫描仪）';
        state.messageTimer = 1.8;
        events |= EVENT_WARN;
      }
    }

    // Land: nearest scanned world, close and slow.
    if (ctrl.land) {
      let best = null;
      let bestD = Infinity;
      for (const planet of state.planets) {
        if (planet.locked || !planet.scanned) continue;
        const p = planetPosition(planet);
        const d = distanceTo(ship, p.x, p.y) - planet.radius;
        if (d <= SHIP.landRange && d < bestD) {
          best = planet;
          bestD = d;
        }
      }
      if (best && shipSpeed(ship) <= SHIP.landMaxSpeed) {
        state.landing = {
          planet: best,
          progress: 0,
          surfaceAngle: Math.atan2(ship.y - planetPosition(best).y, ship.x - planetPosition(best).x),
        };
        spawnSparkles(state, ship.x, ship.y, '#cbb98a', 12);
        addLog(state, `着陆 ${best.name}，开始采集……`);
      } else if (best) {
        state.message = '速度太快，无法着陆——先减速';
        state.messageTimer = 1.6;
        events |= EVENT_WARN;
      } else {
        state.message = '附近没有可登陆的已扫描行星';
        state.messageTimer = 1.6;
        events |= EVENT_WARN;
      }
    }

    if (ctrl.upgrade) events |= buyUpgrade(state, ctrl.upgrade);

    // Fuel: warn once at 25, and strand the ship if it runs dry adrift.
    if (!state.fuelWarned && ship.fuel <= 25) {
      state.fuelWarned = true;
      addLog(state, '警告：燃料不足 25，尽快前往气态或冰原行星补给。');
      events |= EVENT_WARN;
    }
    if (ship.fuel <= 0) {
      if (shipSpeed(ship) < 3) {
        state.strandedTimer += dt;
        if (state.strandedTimer > 2) {
          state.over = true;
          state.overReason = 'stranded';
          state.score = computeScore(state);
          addLog(state, '燃料耗尽，飞船漂流在深空之中……');
          return events | EVENT_OVER;
        }
      } else {
        state.strandedTimer = 0;
      }
    } else {
      state.strandedTimer = 0;
    }
  }

  // A full survey ends the expedition early, with the clock's bonus intact.
  if (state.scannedCount === state.planets.length && state.harvestedCount === state.planets.length) {
    state.over = true;
    state.overReason = 'surveyed';
    state.score = computeScore(state);
    addLog(state, '全星系勘测完成！');
    return events | EVENT_OVER;
  }

  state.score = computeScore(state);
  return events;
}

/** The newest log lines, oldest first, for the HUD. */
export function recentLog(state, count = LOG_LINES) {
  return state.log.slice(-count);
}
