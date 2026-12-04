// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (point at the next worthwhile world, burn when lined up, brake when
// close, scan in range, land slow), so the frame is what a short expedition really
// looks like and the same seed always gives the same frame.

import { SHIP } from './config.js';
import { EVENT_OVER, cargoFree, scannerRange } from './world.js';
import { distanceTo, shipSpeed, wrapAngle } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 200;
const SAMPLE = 1 / 30;

/** Where a planet is right now, in world space. */
function planetAt(planet) {
  return { x: Math.cos(planet.angle) * planet.orbit, y: Math.sin(planet.angle) * planet.orbit };
}

/**
 * Pick the next world worth visiting: a refuel world when the tank is low, a
 * scanned world worth landing on when one is nearby, else the nearest unscanned
 * world, else the nearest world still holding yield.
 */
function pickTarget(state) {
  const ship = state.ship;
  const lowFuel = ship.fuel < 32;
  let scan = null;
  let scanD = Infinity;
  let harvest = null;
  let harvestD = Infinity;
  for (const planet of state.planets) {
    if (planet.locked) continue;
    const p = planetAt(planet);
    const d = distanceTo(ship, p.x, p.y);
    if (!planet.scanned) {
      if (d < scanD) {
        scanD = d;
        scan = planet;
      }
    } else if (!planet.harvested && (planet.ore > 0 || planet.data > 0 || planet.fuel > 0)) {
      if (d < harvestD) {
        harvestD = d;
        harvest = planet;
      }
    }
  }
  if (lowFuel) {
    // A refuel world comes first, scanned or not: scan it on arrival, then land.
    let refuel = null;
    let refuelD = Infinity;
    for (const planet of state.planets) {
      if (planet.locked || planet.fuel <= 0) continue;
      const p = planetAt(planet);
      const d = distanceTo(ship, p.x, p.y);
      if (d < refuelD) {
        refuelD = d;
        refuel = planet;
      }
    }
    if (refuel) return refuel;
  }
  // Land on a nearby scanned world before chasing the next scan: harvesting is
  // what pays for the upgrades, and a world left behind is a wasted trip.
  if (harvest && harvestD < 800) return harvest;
  if (scan) return scan;
  return harvest;
}

/**
 * Steer toward `target` with a velocity controller: aim for a speed that shrinks
 * with distance, point the nose along the velocity error and burn while it is
 * large. The ship arrives slow enough to land instead of overshooting the world.
 */
function autopilot(state) {
  const ship = state.ship;
  const ctrl = { thrust: false, turn: 0, scan: false, land: false, upgrade: null };

  // Spend spare resources on the ship whenever a track is affordable: cargo first
  // when the hold is nearly full, then the scanner, then the engine.
  const free = cargoFree(state);
  if (free < 15 && state.cargo.ore >= 30 * (state.upgrades.cargo + 1)) ctrl.upgrade = 'cargo';
  else if (state.cargo.data >= 25 * (state.upgrades.scanner + 1) && state.upgrades.scanner < 3) ctrl.upgrade = 'scanner';
  else if (state.cargo.ore >= 20 * (state.upgrades.engine + 1) && state.cargo.data >= 15 * (state.upgrades.engine + 1) && state.upgrades.engine < 3) ctrl.upgrade = 'engine';

  const target = pickTarget(state);
  if (!target) return ctrl;
  const p = planetAt(target);
  const dx = p.x - ship.x;
  const dy = p.y - ship.y;
  const centreDist = Math.max(1, Math.hypot(dx, dy));
  const dist = centreDist - target.radius;
  const speed = shipSpeed(ship);

  // Scan as soon as the dish can reach an unscanned world.
  if (!target.scanned && dist <= scannerRange(state)) {
    ctrl.scan = true;
    return ctrl;
  }
  // Land when close, slow and scanned.
  if (target.scanned && dist <= SHIP.landRange && speed <= SHIP.landMaxSpeed) {
    ctrl.land = true;
    return ctrl;
  }

  const wantSpeed = Math.min(160, Math.max(22, dist * 0.55));
  const dvx = (dx / centreDist) * wantSpeed - ship.vx;
  const dvy = (dy / centreDist) * wantSpeed - ship.vy;
  const wantAngle = Math.atan2(dvy, dvx);
  const diff = wrapAngle(wantAngle - ship.angle);
  ctrl.turn = diff > 0.2 ? 1 : diff < -0.2 ? -1 : 0;
  ctrl.thrust = Math.abs(diff) < 0.6 && Math.hypot(dvx, dvy) > 14;
  return ctrl;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) {
      for (const planet of state.planets) planet.angle += planet.omega * SAMPLE;
      state.elapsed += SAMPLE;
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const step = 1 / 60;
  let events = 0;
  for (let i = 0; i < limit / step; i += 1) {
    const ctrl = autopilot(state);
    // stepWorld is imported by main; here we drive the world through its own step.
    events = world.step(step, ctrl, false);
    if (events & EVENT_OVER) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
