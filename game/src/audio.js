// Synthesised sound: every effect is a small WebAudio gesture — soft paper
// footsteps, a brass key chime, the portal's rising compass hum — over a
// quiet two-oscillator parchment ambience. No audio files, no network.

let audioContext = null;
let masterGain = null;
let ambienceNodes = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}

/** Create the context on the first user gesture (browser autoplay rules). */
export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') {
      // Some environments (headless, no audio device) refuse to resume;
      // sound is a garnish, never a reason to log an error.
      audioContext.resume().catch(() => {});
    }
    return audioContext;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  audioContext = new AudioCtor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(audioContext.destination);
  startAmbience();
  return audioContext;
}

function tone({ frequency, endFrequency, type = 'sine', seconds = 0.18, volume = 0.16, delay = 0 }) {
  if (!audioContext || muted) return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), start + seconds);
  }
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(masterGain);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

function paperNoise(seconds = 0.07, volume = 0.05, delay = 0) {
  if (!audioContext || muted) return;
  const start = audioContext.currentTime + delay;
  const length = Math.floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(start);
}

/** A hushed pad: two detuned triangles breathing through a slow LFO. */
function startAmbience() {
  if (!audioContext || ambienceNodes) return;
  const gain = audioContext.createGain();
  gain.gain.value = 0.028;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const oscA = audioContext.createOscillator();
  const oscB = audioContext.createOscillator();
  oscA.type = 'triangle';
  oscB.type = 'triangle';
  oscA.frequency.value = 196; // G3
  oscB.frequency.value = 294.6; // ~D4, a fifth above
  const lfo = audioContext.createOscillator();
  const lfoGain = audioContext.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(gain.gain);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain).connect(masterGain);
  oscA.start();
  oscB.start();
  lfo.start();
  ambienceNodes = { oscA, oscB, lfo, gain };
}

export const playStep = () => paperNoise(0.06, 0.035);
export const playBump = () => tone({ frequency: 110, endFrequency: 70, type: 'triangle', seconds: 0.09, volume: 0.08 });
export const playKeyPickup = () => {
  tone({ frequency: 1318, type: 'triangle', seconds: 0.22, volume: 0.16 });
  tone({ frequency: 1760, type: 'triangle', seconds: 0.3, volume: 0.14, delay: 0.09 });
  paperNoise(0.12, 0.04, 0.02);
};
export const playGemPickup = () => {
  tone({ frequency: 1568, type: 'sine', seconds: 0.16, volume: 0.13 });
  tone({ frequency: 2093, type: 'sine', seconds: 0.22, volume: 0.1, delay: 0.06 });
};
export const playPortalOpen = () => {
  [523, 659, 784, 1046].forEach((frequency, i) =>
    tone({ frequency, type: 'triangle', seconds: 0.42, volume: 0.15, delay: i * 0.11 }));
};
export const playCaught = () => {
  tone({ frequency: 220, endFrequency: 82, type: 'sawtooth', seconds: 0.42, volume: 0.16 });
  paperNoise(0.25, 0.09);
};
export const playPulse = () =>
  tone({ frequency: 880, endFrequency: 1760, type: 'sine', seconds: 0.5, volume: 0.1 });
export const playChalk = () => paperNoise(0.14, 0.07);
export const playChapterWin = () => {
  [392, 523, 659, 784, 1046].forEach((frequency, i) =>
    tone({ frequency, type: 'triangle', seconds: 0.55, volume: 0.16, delay: i * 0.13 }));
};
export const playLose = () => {
  [392, 330, 262, 196].forEach((frequency, i) =>
    tone({ frequency, type: 'triangle', seconds: 0.6, volume: 0.15, delay: i * 0.18 }));
};
export const playClick = () => tone({ frequency: 740, type: 'triangle', seconds: 0.07, volume: 0.08 });
export const playLockedRattle = () => {
  tone({ frequency: 180, type: 'square', seconds: 0.07, volume: 0.05 });
  tone({ frequency: 150, type: 'square', seconds: 0.07, volume: 0.05, delay: 0.09 });
};
