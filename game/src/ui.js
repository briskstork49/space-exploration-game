// Small text helpers the renderer and the debrief screen share: clock formatting,
// the score breakdown, and the upgrade shop lines.

import { SCORE, UPGRADES, costFor } from './config.js';

/** Seconds since launch as MM:SS. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** One line per score component, for the end screen. */
export function scoreLines(state) {
  const levels = state.upgrades.cargo + state.upgrades.engine + state.upgrades.scanner;
  return [
    { label: '矿石', value: state.cargo.ore, points: state.cargo.ore * SCORE.ore },
    { label: '数据', value: state.cargo.data, points: state.cargo.data * SCORE.data },
    { label: '发现行星', value: `${state.discoveries} / ${state.planets.length}`, points: state.discoveries * SCORE.discovery },
    { label: '升级', value: `${levels} 级`, points: levels * SCORE.upgradeLevel },
    { label: '剩余燃料', value: `${Math.round(state.ship.fuel)}`, points: Math.round(state.ship.fuel) * SCORE.fuelLeft },
  ];
}

/** One shop line per upgrade track, with its key, level and next cost. */
export function upgradeLines(state) {
  return Object.keys(UPGRADES).map((kind) => {
    const def = UPGRADES[kind];
    const level = state.upgrades[kind];
    const cost = level >= def.max ? null : costFor(kind, level);
    return {
      kind,
      key: def.key,
      name: def.name,
      level,
      max: def.max,
      cost,
      affordable: cost !== null && state.cargo.ore >= cost.ore && state.cargo.data >= cost.data,
    };
  });
}

/** Short hint for what the ship can do right now, shown under the HUD. */
export function contextHint(state) {
  if (state.scanning) return '扫描中……保持静止';
  if (state.landing) return '采集作业中……';
  if (state.ship.fuel <= 0) return '燃料耗尽！漂流中……';
  if (state.ship.fuel <= 25) return '燃料告急——前往气态 / 冰原行星补给';
  return '↑ 推力 · ← → 转向 · E 扫描 · L 登陆 · 1/2/3 升级 · P 暂停';
}
