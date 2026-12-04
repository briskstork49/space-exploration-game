// Everything the player sees: the starfield, the sun, the worlds, the ship, the
// HUD (resources, fuel, log, star chart), and the title / pause / debrief screens.
// The renderer never changes the world; it only paints a state.

import { FIELD, FONT, PALETTE, PLANET_TYPES, SYSTEM_RADIUS } from './config.js';
import { cargoCapacity, cargoUsed, recentLog, scannerRange } from './world.js';
import { formatClock, scoreLines, upgradeLines, contextHint } from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    rr(x, y, w, h, 10);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(str, x, y, size, color, align = 'left', weight = '') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function drawBackground(state, camX, camY) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.spaceTop);
    g.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Nebulae drift slower than the ship: a faint parallax wash.
    for (const n of state.backdrop.nebulae) {
      const x = n.x - camX * 0.35 + FIELD.width / 2;
      const y = n.y - camY * 0.35 + FIELD.height / 2;
      const col = n.hue === 'purple' ? '88, 60, 180' : n.hue === 'teal' ? '24, 120, 140' : '180, 60, 110';
      const rg = ctx.createRadialGradient(x, y, 0, x, y, n.r);
      rg.addColorStop(0, `rgba(${col}, 0.20)`);
      rg.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
    }

    // Stars in three parallax layers, twinkling gently.
    for (const s of state.backdrop.stars) {
      const par = 0.2 + s.layer * 0.25;
      let x = (s.x - camX * par + FIELD.width / 2) % (FIELD.width + 40);
      let y = (s.y - camY * par + FIELD.height / 2) % (FIELD.height + 40);
      if (x < -20) x += FIELD.width + 40;
      if (y < -20) y += FIELD.height + 40;
      const tw = 0.55 + 0.45 * Math.sin(state.elapsed * 1.6 + s.tw);
      ctx.globalAlpha = tw * (0.5 + s.layer * 0.25);
      ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun() {
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 260);
    rg.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    rg.addColorStop(0.25, 'rgba(255, 179, 71, 0.55)');
    rg.addColorStop(0.6, 'rgba(255, 106, 42, 0.16)');
    rg.addColorStop(1, 'rgba(255, 106, 42, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 260, 0, TAU);
    ctx.fill();
    const core = ctx.createRadialGradient(-18, -18, 4, 0, 0, 78);
    core.addColorStop(0, PALETTE.sunCore);
    core.addColorStop(0.55, PALETTE.sunMid);
    core.addColorStop(1, PALETTE.sunEdge);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, TAU);
    ctx.fill();
    text('恒星 · 烛阳', 0, 108, 15, PALETTE.muted, 'center');
  }

  function drawPlanet(state, planet) {
    const x = Math.cos(planet.angle) * planet.orbit;
    const y = Math.sin(planet.angle) * planet.orbit;
    const def = PLANET_TYPES[planet.type];
    const dim = planet.locked ? 0.35 : 1;

    // Faint orbit ring, so the system's shape reads at a glance.
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = '#8fb8d8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, planet.orbit, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = dim;

    // Atmosphere halo.
    const halo = ctx.createRadialGradient(0, 0, planet.radius * 0.8, 0, 0, planet.radius * 1.7);
    halo.addColorStop(0, def.glow + '55');
    halo.addColorStop(1, def.glow + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius * 1.7, 0, TAU);
    ctx.fill();

    // Body, lit from the sun's side.
    const lx = -Math.cos(planet.angle);
    const ly = -Math.sin(planet.angle);
    const body = ctx.createRadialGradient(
      lx * planet.radius * 0.4, ly * planet.radius * 0.4, planet.radius * 0.1,
      0, 0, planet.radius,
    );
    body.addColorStop(0, def.base);
    body.addColorStop(0.75, def.dark);
    body.addColorStop(1, '#0a0d18');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, TAU);
    ctx.fill();

    // Surface marks, clipped to the disc.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, TAU);
    ctx.clip();
    for (const m of planet.surface) {
      if (m.band) {
        ctx.globalAlpha = dim * 0.5;
        ctx.fillStyle = m.shade > 1 ? '#ffffff' : '#000000';
        ctx.fillRect(-planet.radius, m.y * planet.radius, planet.radius * 2, planet.radius * m.w);
        ctx.globalAlpha = dim;
      } else {
        ctx.globalAlpha = dim * 0.45;
        ctx.fillStyle = m.shade > 1 ? '#ffffff' : '#000000';
        ctx.beginPath();
        ctx.arc(m.dx, m.dy, m.r, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = dim;
        if (m.ring) {
          ctx.strokeStyle = '#e8dcff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(m.dx, m.dy, m.r + 4, 0, TAU);
          ctx.stroke();
        }
      }
    }
    // Night side shading, away from the sun.
    const night = ctx.createLinearGradient(lx * planet.radius, ly * planet.radius, -lx * planet.radius, -ly * planet.radius);
    night.addColorStop(0, 'rgba(0,0,0,0)');
    night.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = night;
    ctx.fillRect(-planet.radius, -planet.radius, planet.radius * 2, planet.radius * 2);
    ctx.restore();

    // Scan ring while the dish sweeps, with a live progress readout.
    if (state.scanning && state.scanning.planet === planet) {
      const p = state.scanning.progress;
      ctx.strokeStyle = PALETTE.data;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 10 + p * 26, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 16, -Math.PI / 2, -Math.PI / 2 + TAU * p);
      ctx.stroke();
      text(`扫描中 ${Math.round(p * 100)}%`, 0, planet.radius + 30, 14, PALETTE.data, 'center', '700');
    }

    // Name and state, always legible against the dark.
    const labelY = -planet.radius - 12;
    if (planet.locked) {
      text('？ 未探明', 0, labelY, 15, PALETTE.muted, 'center', '600');
    } else if (planet.scanned) {
      text(`${planet.name} · ${planet.label}`, 0, labelY, 15, PALETTE.text, 'center', '600');
      const res = `矿 ${planet.ore} · 数 ${planet.data}` + (planet.fuel > 0 ? ` · 燃 ${planet.fuel}` : '');
      text(planet.harvested ? `${res} · 已采空` : res, 0, labelY + 18, 12, planet.harvested ? PALETTE.muted : PALETTE.gold, 'center');
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 5, 0, TAU);
      ctx.stroke();
    } else {
      text(`${planet.name} · ${planet.label}`, 0, labelY, 15, PALETTE.text, 'center', '600');
      text('未扫描 · 按 E 扫描', 0, labelY + 18, 12, PALETTE.muted, 'center');
    }
    ctx.restore();
  }

  function drawShip(state) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Engine flame, flickering while the thruster burns.
    if (ship.thrusting || ship.flame > 0) {
      const flick = 16 + Math.random() * 14;
      const fg = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      fg.addColorStop(0, PALETTE.flameCore);
      fg.addColorStop(1, 'rgba(255, 106, 42, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Hull: a sleek dart with swept fins and a glass canopy.
    ctx.fillStyle = PALETTE.shipHull;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-13, -7);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipGlass;
    ctx.beginPath();
    ctx.ellipse(6, 0, 6, 3.4, 0, 0, TAU);
    ctx.fill();

    // Landing skids glow while harvesting.
    if (state.landing) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, TAU * state.landing.progress);
      ctx.stroke();
    }
    ctx.restore();

    // Scan range, a faint circle so the player can feel the dish's reach.
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = PALETTE.data;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scannerRange(state), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(state) {
    const x = 1052;
    const y = 492;
    const w = 216;
    const h = 216;
    panel(x, y, w, h);
    text('星图', x + 12, y + 22, 15, PALETTE.text, 'left', '600');
    text(`${state.discoveries}/${state.planets.length} 发现`, x + w - 12, y + 22, 13, PALETTE.muted, 'right');
    const cx = x + w / 2;
    const cy = y + 34 + (h - 40) / 2;
    const scale = (h - 48) / 2 / (SYSTEM_RADIUS + 120);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, TAU);
    ctx.fill();
    for (const planet of state.planets) {
      const px = cx + Math.cos(planet.angle) * planet.orbit * scale;
      const py = cy + Math.sin(planet.angle) * planet.orbit * scale;
      const def = PLANET_TYPES[planet.type];
      if (planet.locked) {
        text('?', px, py + 4, 12, PALETTE.muted, 'center', '600');
      } else {
        ctx.fillStyle = planet.scanned ? def.base : '#5a6a82';
        ctx.beginPath();
        ctx.arc(px, py, planet.scanned ? 5 : 4, 0, TAU);
        ctx.fill();
        if (planet.scanned && !planet.harvested) {
          ctx.strokeStyle = PALETTE.gold;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, TAU);
          ctx.stroke();
        }
      }
    }
    // The ship, always visible on the chart.
    const sx = cx + state.ship.x * scale;
    const sy = cy + state.ship.y * scale;
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.ship.angle);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state) {
    // Top-left: resources, fuel, clock, discoveries.
    panel(12, 12, 470, 96);
    text('矿石', 26, 36, 15, PALETTE.ore, 'left', '600');
    text(`${state.cargo.ore}`, 70, 36, 17, PALETTE.text, 'left', '700');
    text('数据', 128, 36, 15, PALETTE.data, 'left', '600');
    text(`${state.cargo.data}`, 172, 36, 17, PALETTE.text, 'left', '700');
    text(`货舱 ${cargoUsed(state)}/${cargoCapacity(state)}`, 240, 36, 15, PALETTE.text, 'left', '600');
    text(`发现 ${state.discoveries}/${state.planets.length}`, 380, 36, 15, PALETTE.gold, 'left', '600');
    // Fuel bar.
    text('燃料', 26, 70, 15, PALETTE.fuel, 'left', '600');
    ctx.fillStyle = '#1c2740';
    rr(70, 56, 180, 16, 8);
    ctx.fill();
    const fw = Math.max(0, state.ship.fuel / 100) * 180;
    ctx.fillStyle = state.ship.fuel <= 25 ? PALETTE.warn : PALETTE.fuel;
    if (fw > 0) {
      rr(70, 56, fw, 16, 8);
      ctx.fill();
    }
    text(`${Math.round(state.ship.fuel)}`, 258, 70, 15, PALETTE.text, 'left', '600');
    text(`任务 ${formatClock(state.timeLeft)}`, 330, 70, 15, PALETTE.text, 'left', '600');

    // Top-right: the upgrade shop.
    panel(798, 12, 470, 96);
    text('飞船升级（按 1 / 2 / 3）', 812, 36, 15, PALETTE.text, 'left', '600');
    const lines = upgradeLines(state);
    lines.forEach((line, i) => {
      const lx = 812 + i * 156;
      const cost = line.cost ? `矿${line.cost.ore} 数${line.cost.data}` : '满级';
      text(`${line.key} ${line.name} Lv${line.level}`, lx, 62, 14, line.affordable ? PALETTE.gold : PALETTE.muted, 'left', '600');
      text(cost, lx, 84, 13, line.affordable ? PALETTE.text : PALETTE.muted, 'left');
    });

    // Bottom-left: the discovery log.
    panel(12, 470, 470, 238);
    text('发现日志', 26, 494, 15, PALETTE.text, 'left', '600');
    const entries = recentLog(state);
    entries.forEach((entry, i) => {
      text(`${entry.time}  ${entry.text}`, 26, 520 + i * 28, 14, i === entries.length - 1 ? PALETTE.text : PALETTE.muted);
    });

    // Bottom-centre: what to do next, and transient warnings.
    const hint = state.message || contextHint(state);
    text(hint, FIELD.width / 2, 700, 14, state.message ? PALETTE.warn : PALETTE.muted, 'center');

    drawMinimap(state);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('星 渊 远 航', FIELD.width / 2, 190, 84, PALETTE.text, 'center', '800');
    text('STARLIGHT EXPEDITION · 一次 180 秒的星系勘测远航', FIELD.width / 2, 232, 20, PALETTE.gold, 'center', '600');
    text('驾驶飞船穿越程序化星系：扫描未知的行星，登陆采集矿石与数据，', FIELD.width / 2, 300, 17, PALETTE.text, 'center');
    text('升级货舱、引擎与扫描仪，在燃料耗尽前解锁更远的星区。', FIELD.width / 2, 328, 17, PALETTE.text, 'center');
    panel(FIELD.width / 2 - 260, 372, 520, 148);
    text('↑ / W　推力　　　　　← → / A D　转向', FIELD.width / 2, 406, 16, PALETTE.text, 'center');
    text('E　扫描行星　　　　　L　登陆采集', FIELD.width / 2, 438, 16, PALETTE.text, 'center');
    text('1 / 2 / 3　升级货舱 / 引擎 / 扫描仪　　P　暂停', FIELD.width / 2, 470, 16, PALETTE.text, 'center');
    text('气态与冰原行星可以补给燃料 —— 别让油箱见底', FIELD.width / 2, 502, 15, PALETTE.warn, 'center');
    const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
    ctx.globalAlpha = pulse;
    text('按 空格 开始远航', FIELD.width / 2, 586, 24, PALETTE.gold, 'center', '700');
    ctx.globalAlpha = 1;
    if (best > 0) text(`最佳得分 ${best}`, FIELD.width / 2, 624, 16, PALETTE.muted, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('已 暂 停', FIELD.width / 2, 340, 56, PALETTE.text, 'center', '800');
    text('按 P 或 空格 继续', FIELD.width / 2, 396, 18, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const title = state.overReason === 'stranded'
      ? '燃料耗尽 · 漂流深空'
      : state.overReason === 'surveyed'
        ? '全星系勘测完成！'
        : '远航结束 · 任务完成';
    text(title, FIELD.width / 2, 168, 48, state.overReason === 'stranded' ? PALETTE.warn : PALETTE.gold, 'center', '800');
    panel(FIELD.width / 2 - 250, 210, 500, 250);
    const lines = scoreLines(state);
    lines.forEach((line, i) => {
      const y = 248 + i * 36;
      text(line.label, FIELD.width / 2 - 220, y, 17, PALETTE.text, 'left');
      text(`${line.value}`, FIELD.width / 2 + 40, y, 17, PALETTE.text, 'right');
      text(`+${line.points}`, FIELD.width / 2 + 220, y, 17, PALETTE.gold, 'right', '700');
    });
    text('总分', FIELD.width / 2 - 220, 248 + lines.length * 36, 20, PALETTE.text, 'left', '700');
    text(`${state.score}`, FIELD.width / 2 + 220, 248 + lines.length * 36, 22, PALETTE.gold, 'right', '800');
    text(`最佳得分 ${best}`, FIELD.width / 2, 512, 16, PALETTE.muted, 'center');
    const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
    ctx.globalAlpha = pulse;
    text('按 空格 再来一次', FIELD.width / 2, 566, 22, PALETTE.gold, 'center', '700');
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    // On the title screen the world sits lower, clear of the title text.
    const camX = state.ship.x;
    const camY = state.ship.y - (screen === SCREEN_TITLE ? 170 : 0);
    drawBackground(state, camX, camY);
    ctx.save();
    ctx.translate(FIELD.width / 2 - camX, FIELD.height / 2 - camY);
    drawSun();
    for (const planet of state.planets) drawPlanet(state, planet);
    drawParticles(state);
    drawShip(state);
    ctx.restore();

    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      drawPaused();
    } else if (screen === SCREEN_OVER) drawOver(state, best);
    else drawHud(state);
  }

  return { draw };
}
