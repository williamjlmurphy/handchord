// Wraps a Tone.js PolySynth so the rest of the app only deals with
// "play this chord" and "set volume 0..1".
class AudioEngine {
  constructor() {
    this.started = false;
    this.currentNotes = [];
    this.gain = null;
    this.synth = null;
    this.targetVolume = 0;
    this.smoothingMs = 80;
  }

  async start(waveform) {
    if (this.started) return;
    await Tone.start();
    this.gain = new Tone.Gain(0).toDestination();
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: waveform || "triangle" },
      envelope: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.4 },
    }).connect(this.gain);
    this.started = true;
  }

  setWaveform(waveform) {
    if (this.synth) this.synth.set({ oscillator: { type: waveform } });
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
