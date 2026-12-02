// Wraps a Tone.js PolySynth so the rest of the app only deals with
// "play this chord" and "set volume 0..1". Every instrument runs through a
// shared warmth filter + chorus + reverb + limiter chain so notes glue
// together smoothly instead of clipping or sounding harsh when a full
// chord (or a thick unison instrument) stacks up a lot of oscillators.
const SMOOTH_ENVELOPE = { attackCurve: "sine", releaseCurve: "sine" };

const INSTRUMENT_PRESETS = {
  triangle: {
    voice: "Synth",
    options: {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.04, decay: 0.15, sustain: 0.85, release: 0.6, ...SMOOTH_ENVELOPE },
    },
  },
  sine: {
    voice: "Synth",
    options: {
      oscillator: { type: "sine" },
      envelope: { attack: 0.04, decay: 0.15, sustain: 0.85, release: 0.6, ...SMOOTH_ENVELOPE },
    },
  },
  sawtooth: {
    voice: "Synth",
    options: {
      oscillator: { type: "sawtooth" },
      envelope: { attack: 0.05, decay: 0.15, sustain: 0.8, release: 0.6, ...SMOOTH_ENVELOPE },
    },
  },
  square: {
    voice: "Synth",
    options: {
      oscillator: { type: "square" },
      envelope: { attack: 0.05, decay: 0.15, sustain: 0.8, release: 0.6, ...SMOOTH_ENVELOPE },
    },
  },
  strings: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsawtooth", count: 3, spread: 18 },
      envelope: { attack: 0.7, decay: 0.3, sustain: 0.8, release: 2.0, ...SMOOTH_ENVELOPE },
    },
  },
  pad: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsine", count: 3, spread: 14 },
      envelope: { attack: 1.0, decay: 0.4, sustain: 0.8, release: 2.6, ...SMOOTH_ENVELOPE },
    },
  },
  bell: {
    voice: "FMSynth",
    options: {
      harmonicity: 2.5,
      modulationIndex: 6,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.006, decay: 1.4, sustain: 0.1, release: 2.2, ...SMOOTH_ENVELOPE },
      modulationEnvelope: { attack: 0.003, decay: 0.4, sustain: 0, release: 0.4 },
    },
  },
  organ: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsquare", count: 2, spread: 12 },
      envelope: { attack: 0.03, decay: 0.08, sustain: 0.9, release: 0.4, ...SMOOTH_ENVELOPE },
    },
  },
};

class AudioEngine {
  constructor() {
    this.started = false;
    this.currentNotes = [];
    this.gain = null;
    this.filter = null;
    this.chorus = null;
    this.reverb = null;
    this.limiter = null;
    this.synth = null;
    this.instrument = "triangle";
    this.targetVolume = 0;
    this.smoothingMs = 80;
  }

  async start(instrument) {
    if (this.started) return;
    await Tone.start();
    this.gain = new Tone.Gain(0).toDestination();
    this.limiter = new Tone.Limiter(-6).connect(this.gain);
    this.reverb = new Tone.Freeverb({ roomSize: 0.78, dampening: 4500 });
    this.reverb.wet.value = 0.24;
    this.reverb.connect(this.limiter);
    this.chorus = new Tone.Chorus({ frequency: 0.9, delayTime: 4, depth: 0.5 }).start();
    this.chorus.wet.value = 0.22;
    this.chorus.connect(this.reverb);
    this.filter = new Tone.Filter({ type: "lowpass", frequency: 3400, Q: 0.5 });
    this.filter.connect(this.chorus);
    this.started = true;
    this.setInstrument(instrument || "triangle");
  }

  setInstrument(instrument) {
    const preset = INSTRUMENT_PRESETS[instrument] || INSTRUMENT_PRESETS.triangle;
    this.instrument = instrument;
    if (this.synth) {
      this.synth.releaseAll();
      this.synth.disconnect();
      this.synth.dispose();
    }
    this.currentNotes = [];
    const VoiceClass = Tone[preset.voice];
    this.synth = new Tone.PolySynth(VoiceClass, preset.options);
    this.synth.set({ volume: -6 });
    this.synth.connect(this.filter);
  }

  setSmoothing(ms) {
    this.smoothingMs = ms;
  }

  playChord(notes) {
    if (!this.started) return;
    const sameChord =
      notes.length === this.currentNotes.length &&
      notes.every((n, i) => n === this.currentNotes[i]);
    if (sameChord) return;

    if (this.currentNotes.length) {
      this.synth.triggerRelease(this.currentNotes);
    }
    if (notes.length) {
      this.synth.triggerAttack(notes);
    }
    this.currentNotes = notes;
  }

  stopChord() {
    if (!this.started || !this.currentNotes.length) return;
    this.synth.triggerRelease(this.currentNotes);
    this.currentNotes = [];
  }

  setVolume(volume01) {
    if (!this.gain) return;
    const clamped = Math.min(1, Math.max(0, volume01));
    this.gain.gain.rampTo(clamped, this.smoothingMs / 1000);
  }
}
