// Gesture mode: two-hand finger-count chord picking. Left hand's finger
// count (0-5) picks a root from the current key's scale; right hand's
// finger count (0-3) picks a chord quality. Both hands held steady play
// the chord; dropping either hand mutes it. Tilting the left wrist inward
// switches the scale to major, tilting it outward switches to minor.
const GestureMode = (function () {
  const chordNameEl = document.getElementById("gestureChordName");
  const romanEl = document.getElementById("gestureRomanLabel");
  const statusEl = document.getElementById("gestureStatus");
  const leftListEl = document.getElementById("leftHandList");
  const rightListEl = document.getElementById("rightHandList");
  const gRootSelect = document.getElementById("gRootSelect");
  const gScaleMinorBtn = document.getElementById("gScaleMinorBtn");
  const gScaleMajorBtn = document.getElementById("gScaleMajorBtn");
  const gOctaveLowBtn = document.getElementById("gOctaveLowBtn");
  const gOctaveHighBtn = document.getElementById("gOctaveHighBtn");
  const gGuideToggleBtn = document.getElementById("gGuideToggleBtn");
  const gGuideReopenBtn = document.getElementById("gGuideReopenBtn");
  const guidePanels = [...document.querySelectorAll(".g-guide")];
  const wavePaths = [
    document.getElementById("waveformPath1"),
    document.getElementById("waveformPath2"),
    document.getElementById("waveformPath3"),
    document.getElementById("waveformPath4"),
  ].filter(Boolean);

  // Hand emoji matching each finger count, 0 (fist) through 5 (open hand).
  const HAND_EMOJI = ["✊", "☝️", "✌️", "\u{1F91F}", "\u{1F596}", "✋"];

  const QUALITIES = [
    { suffix: "", label: "Triad" },
    { suffix: "7", label: "Dom 7" },
    { suffix: "maj7", label: "Maj 7" },
    { suffix: "m7", label: "Min 7" },
  ];
  const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const STABLE_FRAMES = 4;

  const TILT_ON = 0.15;

  let active = false;
  let octave = 3;
  let scaleType = "major";
  let smoothedTilt = 0;
  let smoothedHandY = null;
  let lastRawLeft = -1, leftStreak = 0, stableLeft = -1;
  let lastRawRight = -1, rightStreak = 0, stableRight = -1;
  let sounding = false;
  let waveT = 0;
  let guideVisible = true;

  function rootsForCurrentKey() {
    const rootIndex = NOTE_NAMES.indexOf(gRootSelect.value);
    const steps = scaleType === "minor" ? MINOR_SCALE_STEPS : MAJOR_SCALE_STEPS;
    return steps.slice(0, 6).map((step) => NOTE_NAMES[(rootIndex + step) % 12]);
  }

  function romanForDegree(i) {
    const qualities = scaleType === "minor" ? MINOR_DEGREE_QUALITIES : MAJOR_DEGREE_QUALITIES;
    const numeral = NUMERALS[i];
    return qualities[i] === "m" || qualities[i] === "dim" ? numeral.toLowerCase() : numeral;
  }

  function renderLegend() {
    const roots = rootsForCurrentKey();
    leftListEl.innerHTML = "";
    roots.forEach((note, i) => {
      const row = document.createElement("div");
      row.className = "gesture-row";
      row.innerHTML = `<span class="g-count">${HAND_EMOJI[i]}</span><span class="g-label">${dualNoteName(note)}</span>`;
      leftListEl.appendChild(row);
    });

    rightListEl.innerHTML = "";
    QUALITIES.forEach((q, i) => {
      const row = document.createElement("div");
      row.className = "gesture-row";
      row.innerHTML = `<span class="g-count">${HAND_EMOJI[i]}</span><span class="g-label">${q.label}</span>`;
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
    refreshSelectionHighlight();
  }

  function setScale(type) {
    scaleType = type;
    renderLegend();
    refreshSelectionHighlight();
  }

  // Low/High and Minor/Major only light up while a chord is actually
  // sounding — otherwise they sit neutral even though a default is selected.
  function refreshSelectionHighlight() {
    gOctaveLowBtn.classList.toggle("active", sounding && octave === 3);
    gOctaveHighBtn.classList.toggle("active", sounding && octave === 5);
    gScaleMinorBtn.classList.toggle("active", sounding && scaleType === "minor");
    gScaleMajorBtn.classList.toggle("active", sounding && scaleType === "major");
  }

  function setGuideVisible(visible) {
    guideVisible = visible;
    guidePanels.forEach((el) => el.classList.toggle("g-guide-hidden", !visible));
    gGuideToggleBtn.textContent = visible ? "Close Guide" : "Show Guide";
    gGuideReopenBtn.hidden = visible;
  }

  gRootSelect.addEventListener("change", renderLegend);
  gScaleMinorBtn.addEventListener("click", () => setScale("minor"));
  gScaleMajorBtn.addEventListener("click", () => setScale("major"));
  gOctaveLowBtn.addEventListener("click", () => setOctave(3));
  gOctaveHighBtn.addEventListener("click", () => setOctave(5));
  gGuideToggleBtn.addEventListener("click", () => setGuideVisible(!guideVisible));
  gGuideReopenBtn.addEventListener("click", () => setGuideVisible(true));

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
      // Tilting the left hand's wrist inward (toward the body) rolls to
      // major; tilting it outward (away from the body) rolls to minor.
      // Smoothed with hysteresis so it doesn't flicker near the midpoint.
      smoothedTilt = smoothedTilt * 0.8 + left.tilt * 0.2;
      if (scaleType !== "major" && smoothedTilt > TILT_ON) setScale("major");
      else if (scaleType !== "minor" && smoothedTilt < -TILT_ON) setScale("minor");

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
      // Volume follows how high up the screen the hands are held — higher
      // up is louder, lower down is quieter — averaged across both wrists
      // and smoothed to avoid jitter.
      const avgY = (left.landmarks[0].y + right.landmarks[0].y) / 2;
      smoothedHandY = smoothedHandY === null ? avgY : smoothedHandY * 0.8 + avgY * 0.2;
      const heightVolume = Math.min(1, Math.max(0, 1 - smoothedHandY));

      const roots = rootsForCurrentKey();
      const symbol = `${roots[stableLeft]}${QUALITIES[stableRight].suffix}`;
      const parsed = parseChordSymbol(symbol, octave);
      if (parsed) {
        chordNameEl.textContent = parsed.label;
        romanEl.textContent = romanForDegree(stableLeft);
        audio.playChord(parsed.notes);
        audio.setVolume(heightVolume * (Number(masterVolumeSlider.value) / 100));
        statusEl.textContent = "Playing";
        if (!sounding) {
          sounding = true;
          refreshSelectionHighlight();
        }
      }
    } else {
      if (sounding) {
        audio.stopChord();
        audio.setVolume(0);
        sounding = false;
        refreshSelectionHighlight();
      }
      chordNameEl.textContent = "—";
      romanEl.textContent = "";
      statusEl.textContent = left || right ? "Show both hands to play" : "No hands detected";
    }
  }

  function animateWaveform() {
    wavePaths.forEach((p) => {
      p.style.opacity = sounding ? "" : "0";
    });
    if (sounding) {
      waveT += 0.07;
      wavePaths.forEach((path, layer) => {
        const phase = layer * 0.9;
        const amp = 14 - layer * 2;
        let d = "M0,30";
        for (let x = 0; x <= 1000; x += 20) {
          const y = 30 + Math.sin(x * 0.025 + waveT + phase) * amp;
          d += ` L${x},${y.toFixed(1)}`;
        }
        path.setAttribute("d", d);
      });
    }
    requestAnimationFrame(animateWaveform);
  }

  return {
    init() {
      renderLegend();
      setOctave(3);
      setScale("major");
      setGuideVisible(true);
      animateWaveform();
    },
    activate() {
      active = true;
      stableLeft = -1;
      stableRight = -1;
      smoothedTilt = 0;
      smoothedHandY = null;
      highlightActive();
    },
    deactivate(audio) {
      active = false;
      if (sounding && audio) {
        audio.stopChord();
        audio.setVolume(0);
      }
      sounding = false;
      refreshSelectionHighlight();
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
