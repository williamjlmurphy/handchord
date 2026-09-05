(function () {
  const video = document.getElementById("video");
  const canvas = document.getElementById("overlay");
  const ctx = canvas.getContext("2d");
  const hint = document.getElementById("permission-hint");
  const videoWrap = document.getElementById("videoWrap");
  const fullscreenBtn = document.getElementById("fullscreenBtn");

  const startBtn = document.getElementById("startBtn");
  const rootSelect = document.getElementById("rootSelect");
  const scaleSelect = document.getElementById("scaleSelect");
  const octaveSelect = document.getElementById("octaveSelect");
  const applyKeyBtn = document.getElementById("applyKeyBtn");
  const customChordsInput = document.getElementById("customChords");
  const applyCustomBtn = document.getElementById("applyCustomBtn");
  const instrumentSelect = document.getElementById("instrumentSelect");
  const smoothSlider = document.getElementById("smoothSlider");
  const mirrorCheck = document.getElementById("mirrorCheck");
  const calibOpenBtn = document.getElementById("calibOpenBtn");
  const calibClosedBtn = document.getElementById("calibClosedBtn");
  const calibOpenVal = document.getElementById("calibOpenVal");
  const calibClosedVal = document.getElementById("calibClosedVal");
  const liveVal = document.getElementById("liveVal");

  const chordNameEl = document.getElementById("chordName");
  const opennessBar = document.getElementById("opennessBar");
  const opennessPct = document.getElementById("opennessPct");
  const statusLine = document.getElementById("statusLine");

  NOTE_NAMES.forEach((n) => {
    const opt = document.createElement("option");
    opt.value = n;
    opt.textContent = n;
    if (n === "C") opt.selected = true;
    rootSelect.appendChild(opt);
  });

  for (let o = 1; o <= 7; o++) {
    const opt = document.createElement("option");
    opt.value = o;
    opt.textContent = o;
    if (o === 4) opt.selected = true;
    octaveSelect.appendChild(opt);
  }

  const wheel = new ChordWheel(buildDiatonicWheel("C", "major", 4));
  const audio = new AudioEngine();

  let calibration = { open: 3.0, closed: 1.3 };
  let smoothedOpenness = 0;
  let smoothedAngleIndex = -1;
  let lastActiveIndex = -1;
  let lastHandSeenAt = 0;
  let wheelSource = { mode: "key", root: "C", scale: "major" };
  let isFullscreen = false;

  function rebuildWheel() {
    const octave = Number(octaveSelect.value);
    if (wheelSource.mode === "custom") {
      const chords = parseCustomChordList(customChordsInput.value, octave);
      if (chords.length >= 2) wheel.setChords(chords);
    } else {
      wheel.setChords(buildDiatonicWheel(wheelSource.root, wheelSource.scale, octave));
    }
  }

  function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
  }
  window.addEventListener("resize", resizeCanvas);

  fullscreenBtn.addEventListener("click", () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      videoWrap.requestFullscreen().catch((err) => {
        statusLine.textContent = `Fullscreen error: ${err.message || err}`;
      });
    }
  });

  document.addEventListener("fullscreenchange", () => {
    isFullscreen = document.fullscreenElement === videoWrap;
    fullscreenBtn.textContent = isFullscreen ? "Exit Fullscreen" : "Fullscreen";
    resizeCanvas();
  });

  function applyMirror() {
    const mirrored = mirrorCheck.checked;
    video.style.transform = mirrored ? "scaleX(-1)" : "none";
    canvas.style.transform = mirrored ? "scaleX(-1)" : "none";
  }
  mirrorCheck.addEventListener("change", applyMirror);
  applyMirror();

  applyKeyBtn.addEventListener("click", () => {
    wheelSource = { mode: "key", root: rootSelect.value, scale: scaleSelect.value };
    customChordsInput.value = "";
    rebuildWheel();
  });

  applyCustomBtn.addEventListener("click", () => {
    const chords = parseCustomChordList(customChordsInput.value, Number(octaveSelect.value));
    if (chords.length >= 2) {
      wheelSource = { mode: "custom" };
      wheel.setChords(chords);
    } else {
      statusLine.textContent = "Enter at least 2 valid chords, e.g. C, G, Am, F";
    }
  });

  octaveSelect.addEventListener("change", rebuildWheel);

  instrumentSelect.addEventListener("change", () => audio.setInstrument(instrumentSelect.value));
  smoothSlider.addEventListener("input", () => audio.setSmoothing(20 + Number(smoothSlider.value) * 4));
  audio.setSmoothing(20 + Number(smoothSlider.value) * 4);

  calibOpenBtn.addEventListener("click", () => {
    calibration.open = smoothedOpenness;
    calibOpenVal.textContent = calibration.open.toFixed(2);
  });
  calibClosedBtn.addEventListener("click", () => {
    calibration.closed = smoothedOpenness;
    calibClosedVal.textContent = calibration.closed.toFixed(2);
  });

  function opennessToVolume(raw) {
    const { open, closed } = calibration;
    if (open <= closed) return 0;
    const t = (raw - closed) / (open - closed);
    return Math.min(1, Math.max(0, t));
  }

  let tracker = null;

  function onResults(result) {
    resizeCanvasIfNeeded();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!result.detected) {
      wheel.draw(ctx, canvas.width, canvas.height, -1, isFullscreen);
      const idleFor = performance.now() - lastHandSeenAt;
      if (idleFor > 300) {
        audio.setVolume(0);
        opennessBar.style.width = "0%";
        opennessPct.textContent = "0%";
      }
      statusLine.textContent = "No hand detected";
      return;
    }

    lastHandSeenAt = performance.now();

    // Smooth openness with an exponential moving average to reduce jitter.
    smoothedOpenness = smoothedOpenness === 0
      ? result.openness
      : smoothedOpenness * 0.7 + result.openness * 0.3;
    liveVal.textContent = smoothedOpenness.toFixed(2);

    const px = result.indexTip.x * canvas.width;
    const py = result.indexTip.y * canvas.height;
    const rawIndex = wheel.indexAt(px, py, canvas.width, canvas.height, isFullscreen);

    if (rawIndex !== -1) {
      smoothedAngleIndex = rawIndex;
    }
    const activeIndex = smoothedAngleIndex;

    wheel.draw(ctx, canvas.width, canvas.height, activeIndex, isFullscreen);
    drawFingerMarker(px, py);

    const volume = opennessToVolume(smoothedOpenness);
    audio.setVolume(volume);

    if (activeIndex !== -1 && wheel.chords[activeIndex]) {
      const chord = wheel.chords[activeIndex];
      chordNameEl.textContent = chord.label;
      if (volume > 0.02) {
        audio.playChord(chord.notes);
      } else if (lastActiveIndex !== -1) {
        audio.stopChord();
      }
      lastActiveIndex = activeIndex;
    } else {
      chordNameEl.textContent = "—";
    }

    opennessBar.style.width = `${Math.round(volume * 100)}%`;
    opennessPct.textContent = `${Math.round(volume * 100)}%`;
    statusLine.textContent = "Tracking hand";
  }

  function drawFingerMarker(x, y) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, 2 * Math.PI);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function resizeCanvasIfNeeded() {
    if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
      resizeCanvas();
    }
  }

  startBtn.addEventListener("click", async () => {
    startBtn.disabled = true;
    startBtn.textContent = "Starting...";
    try {
      await audio.start(instrumentSelect.value);
      resizeCanvas();
      tracker = new HandTracker({ videoEl: video, onResults });
      await tracker.start();
      hint.hidden = true;
      startBtn.textContent = "Camera running";
    } catch (err) {
      console.error(err);
      startBtn.disabled = false;
      startBtn.textContent = "Start Camera";
      statusLine.textContent = `Error: ${err.message || err}`;
    }
  });
})();
