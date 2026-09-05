// Basic chord theory: parsing chord symbols and generating diatonic wheels.
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const CHORD_INTERVALS = {
  "": [0, 4, 7],
  "maj": [0, 4, 7],
  "M": [0, 4, 7],
  "m": [0, 3, 7],
  "min": [0, 3, 7],
  "-": [0, 3, 7],
  "dim": [0, 3, 6],
  "o": [0, 3, 6],
  "aug": [0, 4, 8],
  "+": [0, 4, 8],
  "7": [0, 4, 7, 10],
  "maj7": [0, 4, 7, 11],
  "M7": [0, 4, 7, 11],
  "m7": [0, 3, 7, 10],
  "min7": [0, 3, 7, 10],
  "dim7": [0, 3, 6, 9],
  "sus2": [0, 2, 7],
  "sus4": [0, 5, 7],
};

const MAJOR_SCALE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE_STEPS = [0, 2, 3, 5, 7, 8, 10];
const MAJOR_DEGREE_QUALITIES = ["maj", "m", "m", "maj", "maj", "m", "dim"];
const MINOR_DEGREE_QUALITIES = ["m", "dim", "maj", "m", "m", "maj", "maj"];

function noteNameFromMidi(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

function parseChordSymbol(symbol, octave = 4) {
  const trimmed = symbol.trim();
  const match = trimmed.match(/^([A-Ga-g])([#b]?)(.*)$/);
  if (!match) return null;

  const [, letter, accidental, qualityRaw] = match;
  let rootIndex = NOTE_NAMES.indexOf(letter.toUpperCase());
  if (accidental === "#") rootIndex += 1;
  if (accidental === "b") rootIndex -= 1;
  rootIndex = ((rootIndex % 12) + 12) % 12;

  const quality = qualityRaw.trim();
  const intervals = CHORD_INTERVALS.hasOwnProperty(quality)
    ? CHORD_INTERVALS[quality]
    : CHORD_INTERVALS[""];

  const rootMidi = 12 * (octave + 1) + rootIndex;
  const notes = intervals.map((interval) => noteNameFromMidi(rootMidi + interval));
  const label = `${letter.toUpperCase()}${accidental}${quality}`;
  return { label, notes };
}

function buildDiatonicWheel(rootName, scaleType, octave = 4) {
  const rootIndex = NOTE_NAMES.indexOf(rootName);
  const steps = scaleType === "minor" ? MINOR_SCALE_STEPS : MAJOR_SCALE_STEPS;
  const qualities = scaleType === "minor" ? MINOR_DEGREE_QUALITIES : MAJOR_DEGREE_QUALITIES;

  return steps.map((step, i) => {
    const degreeRoot = NOTE_NAMES[(rootIndex + step) % 12];
    const symbol = `${degreeRoot}${qualities[i] === "maj" ? "" : qualities[i]}`;
    return parseChordSymbol(symbol, octave);
  });
}

function parseCustomChordList(text, octave = 4) {
  return text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((symbol) => parseChordSymbol(symbol, octave))
    .filter(Boolean);
}
