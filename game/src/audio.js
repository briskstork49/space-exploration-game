// Synthesised sound effects, all WebAudio, no audio files: a filtered-noise
// thruster, sweeps for the scanner, blips for harvests, a chord for upgrades and a
// low warning pulse. Nothing here runs until the first user gesture creates the
// AudioContext, so screenshot scenes stay silent.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (thrustNodes) this.thrust(false);
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Hold the thruster loop while the ship burns. */
    thrust(on) {
      if (!ensure()) return;
      if (on && !thrustNodes && !muted) {
        const len = ctx.sampleRate;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.08);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start();
        thrustNodes = { src, gain };
      } else if (!on && thrustNodes) {
        const nodes = thrustNodes;
        thrustNodes = null;
        nodes.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
        nodes.src.stop(ctx.currentTime + 0.12);
      }
    },
    click() {
      tone(660, 0.07, 'triangle', 0.18);
    },
    scanStart() {
      tone(420, 0.5, 'sine', 0.16, 1250);
    },
    scanDone() {
      tone(880, 0.12, 'sine', 0.2);
      setTimeout(() => tone(1320, 0.16, 'sine', 0.18), 90);
    },
    harvest() {
      tone(520, 0.1, 'triangle', 0.2, 780);
      setTimeout(() => tone(780, 0.12, 'triangle', 0.18, 1040), 110);
    },
    land() {
      noiseBurst(0.25, 0.25, 500);
      tone(220, 0.2, 'sine', 0.2, 110);
    },
    upgrade() {
      tone(523, 0.14, 'triangle', 0.2);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.2), 90);
      setTimeout(() => tone(784, 0.22, 'triangle', 0.22), 180);
    },
    warn() {
      tone(196, 0.16, 'square', 0.1, 165);
    },
    unlockChime() {
      tone(587, 0.12, 'sine', 0.18);
      setTimeout(() => tone(880, 0.2, 'sine', 0.18), 110);
    },
    end(win) {
      if (win) {
        [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.2), i * 130));
      } else {
        tone(330, 0.5, 'sine', 0.2, 110);
      }
    },
  };
}
