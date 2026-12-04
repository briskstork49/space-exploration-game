// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_HARVEST, EVENT_LAND, EVENT_OVER, EVENT_SCAN, EVENT_UNLOCK, EVENT_UPGRADE, EVENT_WARN } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_LAND,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_SCAN,
  ACTION_UPGRADE_CARGO,
  ACTION_UPGRADE_ENGINE,
  ACTION_UPGRADE_SCANNER,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

// Debug hook for automated play-tests: exposes the world and the current screen.
window.__world = world;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  window.__screen = () => screen;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce('远航开始。扫描行星，采集资源。');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.thrust(false);
    audio.end(world.state.overReason !== 'stranded');
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`远航结束。得分 ${world.state.score}。最佳 ${best}。`);
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN) audio.scanDone();
    if (events & EVENT_LAND) audio.land();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_UPGRADE) audio.upgrade();
    if (events & EVENT_UNLOCK) audio.unlockChime();
    if (events & EVENT_WARN) audio.warn();
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? '已静音。' : '声音已恢复。');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return null;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('已暂停。');
      return null;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('继续远航。');
      return null;
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: false, turn: 0, scan: false, land: false, upgrade: null }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const steering = input.steering();
    const ctrl = {
      thrust: steering.thrust,
      turn: steering.turn,
      scan: Boolean(actions & ACTION_SCAN),
      land: Boolean(actions & ACTION_LAND),
      upgrade: actions & ACTION_UPGRADE_CARGO
        ? 'cargo'
        : actions & ACTION_UPGRADE_ENGINE
          ? 'engine'
          : actions & ACTION_UPGRADE_SCANNER
            ? 'scanner'
            : null,
    };
    if (actions & ACTION_SCAN) audio.scanStart();
    const events = world.step(STEP, ctrl, false);
    audio.thrust(world.state.ship.thrusting && !world.state.scanning && !world.state.landing);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (actions === null) {
      accumulator = 0;
    } else if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('已暂停。');
    }
  });

  announce('星渊远航。按空格开始。');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
