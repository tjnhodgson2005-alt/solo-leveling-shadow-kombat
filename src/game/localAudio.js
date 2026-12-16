const melody = [220, 261.63, 293.66, 369.99, 329.63, 293.66, 246.94, 196];
const effects = {
  light: { frequency: 620, end: 360, duration: 0.11, wave: 'square', level: 0.13 },
  heavy: { frequency: 180, end: 90, duration: 0.22, wave: 'sawtooth', level: 0.2 },
  special: { frequency: 260, end: 720, duration: 0.34, wave: 'triangle', level: 0.2 },
  ultimate: { frequency: 100, end: 880, duration: 0.72, wave: 'sawtooth', level: 0.24 },
  block: { frequency: 230, end: 140, duration: 0.09, wave: 'triangle', level: 0.11 },
  dodge: { frequency: 500, end: 1100, duration: 0.16, wave: 'sine', level: 0.09 },
  victory: { frequency: 330, end: 660, duration: 0.6, wave: 'triangle', level: 0.16 },
};

export function createLocalAudio(initialSettings, onStatus = () => {}) {
  let context = null;
  let musicBus = null;
  let effectsBus = null;
  let musicOscillators = [];
  let musicTimer = null;
  let melodyStep = 0;
  let available = true;
  let settings = {
    musicVolume: initialSettings.musicVolume,
    effectsVolume: initialSettings.effectsVolume,
    musicMuted: initialSettings.musicMuted,
    effectsMuted: initialSettings.effectsMuted,
  };

  function updateStatus(text) {
    onStatus(text);
  }

  function applyGains() {
    if (!context || !musicBus || !effectsBus) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(settings.musicMuted ? 0 : settings.musicVolume, now, 0.04);
    effectsBus.gain.setTargetAtTime(settings.effectsMuted ? 0 : settings.effectsVolume, now, 0.025);
  }

  function ensureContext() {
    if (context || !available) return context;
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) {
      available = false;
      updateStatus('Audio is unavailable in this browser; the game remains playable.');
      return null;
    }

    try {
      context = new AudioContextClass();
      musicBus = context.createGain();
      effectsBus = context.createGain();
      musicBus.connect(context.destination);
      effectsBus.connect(context.destination);
      applyGains();
      updateStatus('Original local synth audio ready.');
    } catch {
      available = false;
      context = null;
      updateStatus('Audio could not start in this browser; the game remains playable.');
    }
    return context;
  }

  function startMusic() {
    if (!context || musicTimer || settings.musicMuted || settings.musicVolume <= 0) return;
    const pad = context.createOscillator();
    const sub = context.createOscillator();
    const padGain = context.createGain();
    const subGain = context.createGain();
    pad.type = 'sine';
    pad.frequency.value = 55;
    sub.type = 'triangle';
    sub.frequency.value = 82.41;
    padGain.gain.value = 0.12;
    subGain.gain.value = 0.045;
    pad.connect(padGain).connect(musicBus);
    sub.connect(subGain).connect(musicBus);
    pad.start();
    sub.start();
    musicOscillators = [pad, sub];

    const playNote = () => {
      if (!context || context.state !== 'running' || settings.musicMuted || settings.musicVolume <= 0) return;
      const now = context.currentTime;
      const voice = context.createOscillator();
      const envelope = context.createGain();
      const frequency = melody[melodyStep % melody.length];
      melodyStep += 1;
      voice.type = 'triangle';
      voice.frequency.setValueAtTime(frequency, now);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(0.045, now + 0.025);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      voice.connect(envelope).connect(musicBus);
      voice.start(now);
      voice.stop(now + 0.44);
      voice.onended = () => {
        voice.disconnect();
        envelope.disconnect();
      };
    };
    playNote();
    musicTimer = window.setInterval(playNote, 480);
  }

  function stopMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = null;
    for (const oscillator of musicOscillators) {
      try { oscillator.stop(); } catch { /* Already stopped. */ }
      oscillator.disconnect();
    }
    musicOscillators = [];
  }

  async function unlock() {
    const audio = ensureContext();
    if (!audio) return false;
    try {
      await audio.resume();
      applyGains();
      startMusic();
      updateStatus('Original local synth music and effects ready.');
      return true;
    } catch {
      updateStatus('Audio is blocked by the browser; the game remains playable.');
      return false;
    }
  }

  function setSettings(nextSettings) {
    settings = {
      musicVolume: Math.max(0, Math.min(1, Number(nextSettings.musicVolume) || 0)),
      effectsVolume: Math.max(0, Math.min(1, Number(nextSettings.effectsVolume) || 0)),
      musicMuted: nextSettings.musicMuted === true,
      effectsMuted: nextSettings.effectsMuted === true,
    };
    applyGains();
    if (!settings.musicMuted && settings.musicVolume > 0 && context?.state === 'running') startMusic();
    if (settings.musicMuted || settings.musicVolume <= 0) stopMusic();
  }

  function playEffect(name) {
    if (settings.effectsMuted || settings.effectsVolume <= 0 || !ensureContext() || context.state !== 'running') return;
    const preset = effects[name];
    if (!preset) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = preset.wave;
    oscillator.frequency.setValueAtTime(preset.frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(preset.end, 1), now + preset.duration);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(preset.level, now + Math.min(0.025, preset.duration / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration);
    oscillator.connect(envelope).connect(effectsBus);
    oscillator.start(now);
    oscillator.stop(now + preset.duration + 0.01);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }

  function destroy() {
    stopMusic();
    context?.close();
    context = null;
  }

  return {
    unlock,
    playEffect,
    setSettings,
    destroy,
    get available() { return available; },
  };
}
