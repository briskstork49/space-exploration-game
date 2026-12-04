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
 * Pick the next world worth visiting: a refuel world when the tank is low, else the
 * nearest unscanned world, else the nearest scanned world still holding yield.
 */
function pickTarget(state) {
  const ship = state.ship;
  const lowFuel = ship.fuel < 32;
  let best = null;
  let bestScore = Infinity;
  for (const planet of state.planets) {
    if (planet.locked) continue;
    const p = planetAt(planet);
    const d = distanceTo(ship, p.x, p.y);
    if (lowFuel) {
      if (planet.fuel <= 0) continue;
      if (!planet.scanned) {
        const score = d + 400;
        if (score < bestScore) {
          bestScore = score;
          best = planet;
        }
        continue;
      }
    }
    if (!planet.scanned) {
      const score = d;
      if (score < bestScore) {
        bestScore = score;
        best = planet;
      }
    } else if (!planet.harvested && (planet.ore > 0 || planet.data > 0 || planet.fuel > 0)) {
      const score = d + 500;
      if (score < bestScore) {
        bestScore = score;
        best = planet;
      }
    }
  }
  return best;
}

/** Steer toward `target` like a careful pilot: line up, burn, brake, then dock. */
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
  const dist = distanceTo(ship, p.x, p.y) - target.radius;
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

  // Brake when closing fast on a nearby world, or the approach overshoots.
  const closing = dist < 280 && speed > 70;
  let wantAngle;
  if (closing) {
    wantAngle = Math.atan2(-ship.vy, -ship.vx);
  } else {
    wantAngle = Math.atan2(p.y - ship.y, p.x - ship.x);
  }
  const diff = wrapAngle(wantAngle - ship.angle);
  ctrl.turn = diff > 0.18 ? 1 : diff < -0.18 ? -1 : 0;
  // Burn only when roughly lined up, and not when already barrelling in.
  ctrl.thrust = Math.abs(diff) < 0.55 && !(dist < 200 && speed > 130);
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
