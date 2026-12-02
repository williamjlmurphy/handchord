// Basic chord theory: parsing chord symbols and generating diatonic wheels.
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// Enharmonic flat spelling for each sharp black-key name, for display only —
// audio/MIDI logic always uses the sharp form from NOTE_NAMES.
const ENHARMONIC_FLATS = {
  "C#": "D♭",
  "D#": "E♭",
  "F#": "G♭",
  "G#": "A♭",
  "A#": "B♭",
};

// "C#" -> "C#/D♭"; natural note names are returned unchanged.
function dualNoteName(name) {
  return ENHARMONIC_FLATS[name] ? `${name}/${ENHARMONIC_FLATS[name]}` : name;
}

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
  "6": [0, 4, 7, 9],
  "m6": [0, 3, 7, 9],
  "7": [0, 4, 7, 10],
  "maj7": [0, 4, 7, 11],
  "M7": [0, 4, 7, 11],
  "m7": [0, 3, 7, 10],
  "min7": [0, 3, 7, 10],
  "dim7": [0, 3, 6, 9],
  "m7b5": [0, 3, 6, 10],
  "aug7": [0, 4, 8, 10],
  "sus2": [0, 2, 7],
  "sus4": [0, 5, 7],
  "7sus4": [0, 5, 7, 10],
  "9": [0, 4, 7, 10, 14],
  "maj9": [0, 4, 7, 11, 14],
  "m9": [0, 3, 7, 10, 14],
  "add9": [0, 4, 7, 14],
  "madd9": [0, 3, 7, 14],
  "11": [0, 4, 7, 10, 14, 17],
  "m11": [0, 3, 7, 10, 14, 17],
  "13": [0, 4, 7, 10, 14, 21],
};

// Ordered list of chord qualities offered in the chord search/builder UI,
// paired with a human-readable name.
const CHORD_QUALITY_CATALOG = [
  { suffix: "", name: "Major" },
  { suffix: "m", name: "Minor" },
  { suffix: "dim", name: "Diminished" },
  { suffix: "aug", name: "Augmented" },
  { suffix: "sus2", name: "Suspended 2nd" },
  { suffix: "sus4", name: "Suspended 4th" },
  { suffix: "6", name: "Major 6th" },
  { suffix: "m6", name: "Minor 6th" },
  { suffix: "7", name: "Dominant 7th" },
  { suffix: "maj7", name: "Major 7th" },
  { suffix: "m7", name: "Minor 7th" },
  { suffix: "dim7", name: "Diminished 7th" },
  { suffix: "m7b5", name: "Half-Diminished 7th" },
  { suffix: "aug7", name: "Augmented 7th" },
  { suffix: "7sus4", name: "7th Suspended 4th" },
  { suffix: "9", name: "Dominant 9th" },
  { suffix: "maj9", name: "Major 9th" },
  { suffix: "m9", name: "Minor 9th" },
  { suffix: "add9", name: "Add 9" },
  { suffix: "madd9", name: "Minor Add 9" },
  { suffix: "11", name: "Dominant 11th" },
  { suffix: "m11", name: "Minor 11th" },
  { suffix: "13", name: "Dominant 13th" },
];

// Every root note x every quality in the catalog, e.g. { symbol: "C#m7", root: "C#", name: "Minor 7th" }.
function buildChordCatalog() {
  const catalog = [];
  for (const root of NOTE_NAMES) {
    for (const quality of CHORD_QUALITY_CATALOG) {
      catalog.push({ symbol: `${root}${quality.suffix}`, root, name: quality.name });
    }
  }
  return catalog;
}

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
