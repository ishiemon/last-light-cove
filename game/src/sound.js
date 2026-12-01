// Fail-silent procedural WebAudio blips (no external audio assets).

export function createSoundSystem() {
  let ctx = null;
  let muted = false;
  let unlocked = false;

  function ensureContext() {
    if (muted || !unlocked) return null;
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch {}
      }
      return ctx;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock() {
    unlocked = true;
    ensureContext();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.08) {
    try {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Mute-safe by design
    }
  }

  return {
    unlock,
    toggleMute,
    isMuted: () => muted,
    playPickup: () => playTone(460, 680, 0.09, 'triangle', 0.07),
    playCraft: () => {
      playTone(320, 480, 0.11, 'square', 0.05);
      playTone(540, 720, 0.14, 'triangle', 0.06);
    },
    playHurt: () => playTone(180, 72, 0.18, 'sawtooth', 0.1),
    playBark: () => playTone(380, 230, 0.12, 'triangle', 0.08),
    playDawn: () => {
      playTone(392, 523, 0.25, 'sine', 0.06);
      playTone(523, 659, 0.32, 'sine', 0.05);
    },
    playVictory: () => {
      playTone(440, 554, 0.22, 'triangle', 0.07);
      playTone(554, 659, 0.28, 'triangle', 0.07);
      playTone(659, 880, 0.45, 'sine', 0.08);
    },
  };
}
