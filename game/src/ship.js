// The expedition ship: position, velocity, heading and fuel, and the one function
// that moves it. Thrust is inertial — the ship keeps drifting after the burn stops —
// and drag slowly bleeds speed off, so every route is a decision about fuel.

import { SHIP } from './config.js';

/** A fresh ship, parked beside the first charted world, nose toward it. */
export function createShip(x, y, angle) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    fuel: SHIP.startFuel,
    thrusting: false,
    /** Seconds of exhaust the renderer still owes the ship (set by the world). */
    flame: 0,
  };
}

/** Wrap an angle into (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Steer the ship for one step. `ctrl` is { thrust, turn } with turn in -1..1.
 * `engineLevel` raises thrust and cuts the fuel burn. Returns fuel burned.
 */
export function steerShip(ship, ctrl, dt, engineLevel) {
  ship.angle = wrapAngle(ship.angle + ctrl.turn * SHIP.turnSpeed * dt);
  ship.thrusting = false;
  let burned = 0;
  if (ctrl.thrust && ship.fuel > 0) {
    const power = SHIP.thrust * (1 + 0.18 * engineLevel);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    burned = SHIP.fuelBurn * (1 - 0.12 * engineLevel) * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
    ship.thrusting = true;
    ship.flame = 0.12;
  }
  // Drag: a fixed fraction of velocity lost each second, so the ship always settles.
  const keep = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= keep;
  ship.vy *= keep;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.flame > 0) ship.flame -= dt;
  return burned;
}

/** Current speed, in px/s. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Distance from the ship to a point. */
export function distanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}
