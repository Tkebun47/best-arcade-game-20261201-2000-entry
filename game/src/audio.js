// Synthesised WebAudio sound effects only — no audio files. Every sound is a
// short oscillator/noise burst built at call time, so the game loads nothing.
// The AudioContext is created lazily on the first user gesture (browsers block
// audio before one), and M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensureContext() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensureContext();
    if (ctx !== null && ctx.state === 'suspended') void ctx.resume();
  }

  function toggleMute() {
    muted = !muted;
    if (master !== null) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function tone(startFreq, endFreq, duration, type, volume, delay) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null || master === null) return;
    const when = ctx.currentTime + (delay ?? 0);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFreq, when);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), when + duration);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.02);
  }

  function noiseBurst(duration, volume, lowpassFreq) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null || master === null) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  /** A bright pop when an enemy burns in the light. */
  function playBurn() {
    tone(720, 180, 0.16, 'triangle', 0.28, 0);
    noiseBurst(0.08, 0.12, 3200);
  }

  /** A warm chime when an ember is collected. */
  function playPickup() {
    tone(880, 880, 0.09, 'sine', 0.22, 0);
    tone(1318, 1318, 0.14, 'sine', 0.18, 0.07);
  }

  /** A low thud when an enemy touches the keeper. */
  function playHurt() {
    tone(160, 48, 0.3, 'sawtooth', 0.32, 0);
    noiseBurst(0.18, 0.2, 700);
  }

  /** A rising whoosh when a flare bursts. */
  function playFlare() {
    noiseBurst(0.28, 0.2, 2400);
    tone(240, 980, 0.24, 'sine', 0.16, 0);
  }

  /** A short fanfare when a wave is cleared. */
  function playWaveClear() {
    tone(523, 523, 0.12, 'triangle', 0.22, 0);
    tone(659, 659, 0.12, 'triangle', 0.22, 0.1);
    tone(784, 784, 0.22, 'triangle', 0.24, 0.2);
  }

  /** A falling sting for game over. */
  function playGameOver() {
    tone(392, 392, 0.22, 'triangle', 0.24, 0);
    tone(311, 311, 0.22, 'triangle', 0.24, 0.22);
    tone(233, 155, 0.5, 'triangle', 0.26, 0.44);
  }

  return {
    unlock, toggleMute, isMuted,
    playBurn, playPickup, playHurt, playFlare, playWaveClear, playGameOver,
  };
}
