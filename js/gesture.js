// Gesture mode: two-hand finger-count chord picking. Left hand's finger
// count (0-5) picks a root from the current key's scale; right hand's
// finger count (0-3) picks a chord quality. Both hands held steady play
// the chord; dropping either hand mutes it.
const GestureMode = (function () {
  const chordNameEl = document.getElementById("gestureChordName");
  const romanEl = document.getElementById("gestureRomanLabel");
  const statusEl = document.getElementById("gestureStatus");
  const leftListEl = document.getElementById("leftHandList");
  const rightListEl = document.getElementById("rightHandList");
  const gRootSelect = document.getElementById("gRootSelect");
  const gScaleSelect = document.getElementById("gScaleSelect");
  const gOctaveLowBtn = document.getElementById("gOctaveLowBtn");
  const gOctaveHighBtn = document.getElementById("gOctaveHighBtn");
  const waveformPath = document.getElementById("waveformPath");

  const QUALITIES = [
    { suffix: "", label: "Triad" },
    { suffix: "7", label: "Dom 7" },
    { suffix: "maj7", label: "Maj 7" },
    { suffix: "m7", label: "Min 7" },
  ];
  const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const STABLE_FRAMES = 4;

  let active = false;
  let octave = 3;
  let lastRawLeft = -1, leftStreak = 0, stableLeft = -1;
  let lastRawRight = -1, rightStreak = 0, stableRight = -1;
  let sounding = false;
  let waveT = 0;

  function rootsForCurrentKey() {
    const rootIndex = NOTE_NAMES.indexOf(gRootSelect.value);
    const steps = gScaleSelect.value === "minor" ? MINOR_SCALE_STEPS : MAJOR_SCALE_STEPS;
    return steps.slice(0, 6).map((step) => NOTE_NAMES[(rootIndex + step) % 12]);
  }

  function romanForDegree(i) {
    const qualities = gScaleSelect.value === "minor" ? MINOR_DEGREE_QUALITIES : MAJOR_DEGREE_QUALITIES;
    const numeral = NUMERALS[i];
    return qualities[i] === "m" || qualities[i] === "dim" ? numeral.toLowerCase() : numeral;
  }

  function renderLegend() {
    const roots = rootsForCurrentKey();
    leftListEl.innerHTML = "";
    roots.forEach((note, i) => {
      const row = document.createElement("div");
      row.className = "gesture-row";
      row.innerHTML = `<span class="g-count">${i}</span><span class="g-label">${note}</span>`;
      leftListEl.appendChild(row);
    });

    rightListEl.innerHTML = "";
    QUALITIES.forEach((q, i) => {
      const row = document.createElement("div");
      row.className = "gesture-row";
      row.innerHTML = `<span class="g-count">${i}</span><span class="g-label">${q.label}</span>`;
      rightListEl.appendChild(row);
    });

    highlightActive();
  }

  function highlightActive() {
    [...leftListEl.children].forEach((row, i) => row.classList.toggle("active", i === stableLeft));
    [...rightListEl.children].forEach((row, i) => row.classList.toggle("active", i === stableRight));
  }

  function setOctave(o) {
    octave = o;
    gOctaveLowBtn.classList.toggle("active", o === 3);
    gOctaveHighBtn.classList.toggle("active", o === 5);
  }

  gRootSelect.addEventListener("change", renderLegend);
  gScaleSelect.addEventListener("change", renderLegend);
  gOctaveLowBtn.addEventListener("click", () => setOctave(3));
  gOctaveHighBtn.addEventListener("click", () => setOctave(5));

  function update(hands, audio, masterVolumeSlider) {
    if (!active) return;

    let left = null;
    let right = null;
    hands.forEach((h) => {
      // MediaPipe's handedness label is computed from the raw (unmirrored)
      // camera frame, while the video is displayed mirrored (selfie view) —
      // so the label is the opposite of the hand the user sees on-screen.
      if (h.handedness === "Right") left = h;
      else right = h;
    });

    if (left) {
      if (left.fingerCount === lastRawLeft) leftStreak++;
      else {
        lastRawLeft = left.fingerCount;
        leftStreak = 0;
      }
      if (leftStreak >= STABLE_FRAMES) stableLeft = Math.min(lastRawLeft, 5);
    } else {
      lastRawLeft = -1;
      leftStreak = 0;
    }

    if (right) {
      if (right.fingerCount === lastRawRight) rightStreak++;
      else {
        lastRawRight = right.fingerCount;
        rightStreak = 0;
      }
      if (rightStreak >= STABLE_FRAMES) stableRight = Math.min(lastRawRight, 3);
    } else {
      lastRawRight = -1;
      rightStreak = 0;
    }

    highlightActive();

    if (left && right && stableLeft >= 0 && stableRight >= 0) {
      const roots = rootsForCurrentKey();
      const symbol = `${roots[stableLeft]}${QUALITIES[stableRight].suffix}`;
      const parsed = parseChordSymbol(symbol, octave);
      if (parsed) {
        chordNameEl.textContent = parsed.label;
        romanEl.textContent = romanForDegree(stableLeft);
        audio.playChord(parsed.notes);
        audio.setVolume(Number(masterVolumeSlider.value) / 100);
        statusEl.textContent = "Playing";
        sounding = true;
      }
    } else {
      if (sounding) {
        audio.stopChord();
        audio.setVolume(0);
        sounding = false;
      }
      chordNameEl.textContent = "—";
      romanEl.textContent = "";
      statusEl.textContent = left || right ? "Show both hands to play" : "No hands detected";
    }
  }

  function animateWaveform() {
    if (waveformPath) {
      waveformPath.style.opacity = sounding ? "1" : "0";
    }
    if (sounding) {
      waveT += 0.07;
      let d = "M0,30";
      for (let x = 0; x <= 1000; x += 20) {
        const y = 30 + Math.sin(x * 0.025 + waveT) * 18;
        d += ` L${x},${y.toFixed(1)}`;
      }
      if (waveformPath) waveformPath.setAttribute("d", d);
    }
    requestAnimationFrame(animateWaveform);
  }

  return {
    init() {
      renderLegend();
      setOctave(3);
      animateWaveform();
    },
    activate() {
      active = true;
      stableLeft = -1;
      stableRight = -1;
      highlightActive();
    },
    deactivate(audio) {
      active = false;
      if (sounding && audio) {
        audio.stopChord();
        audio.setVolume(0);
      }
      sounding = false;
      chordNameEl.textContent = "—";
      romanEl.textContent = "";
      statusEl.textContent = "Show both hands to play";
    },
    update,
    syncInstrument(name) {
      // Called from main.js so the gesture-mode instrument select mirrors the
      // circle-mode one (they share one AudioEngine instance).
      const sel = document.getElementById("gInstrumentSelect");
      if (sel) sel.value = name;
    },
  };
})();
