// Wraps a Tone.js PolySynth so the rest of the app only deals with
// "play this chord" and "set volume 0..1". Every instrument runs through a
// shared chorus + reverb chain to give the plain waveforms a fuller,
// more spacious character.
const INSTRUMENT_PRESETS = {
  triangle: {
    voice: "Synth",
    options: {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.4 },
    },
  },
  sine: {
    voice: "Synth",
    options: {
      oscillator: { type: "sine" },
      envelope: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.4 },
    },
  },
  sawtooth: {
    voice: "Synth",
    options: {
      oscillator: { type: "sawtooth" },
      envelope: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.4 },
    },
  },
  square: {
    voice: "Synth",
    options: {
      oscillator: { type: "square" },
      envelope: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.4 },
    },
  },
  strings: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsawtooth", count: 5, spread: 40 },
      envelope: { attack: 0.6, decay: 0.3, sustain: 0.85, release: 1.8 },
    },
  },
  pad: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsine", count: 4, spread: 30 },
      envelope: { attack: 0.9, decay: 0.4, sustain: 0.8, release: 2.4 },
    },
  },
  bell: {
    voice: "FMSynth",
    options: {
      harmonicity: 3.01,
      modulationIndex: 14,
      oscillator: { type: "sine" },
      modulation: { type: "square" },
      envelope: { attack: 0.005, decay: 1.2, sustain: 0.15, release: 2.5 },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 },
    },
  },
  organ: {
    voice: "Synth",
    options: {
      oscillator: { type: "fatsquare", count: 3, spread: 20 },
      envelope: { attack: 0.02, decay: 0.05, sustain: 1, release: 0.3 },
    },
  },
};

class AudioEngine {
  constructor() {
    this.started = false;
    this.currentNotes = [];
    this.gain = null;
    this.chorus = null;
    this.reverb = null;
    this.synth = null;
    this.instrument = "triangle";
    this.targetVolume = 0;
    this.smoothingMs = 80;
  }

  async start(instrument) {
    if (this.started) return;
    await Tone.start();
    this.gain = new Tone.Gain(0).toDestination();
    this.reverb = new Tone.Freeverb({ roomSize: 0.82, dampening: 3000 });
    this.reverb.wet.value = 0.35;
    this.reverb.connect(this.gain);
    this.chorus = new Tone.Chorus({ frequency: 1.4, delayTime: 3.5, depth: 0.7 }).start();
    this.chorus.wet.value = 0.35;
    this.chorus.connect(this.reverb);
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
    this.synth = new Tone.PolySynth(VoiceClass, preset.options).connect(this.chorus);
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
