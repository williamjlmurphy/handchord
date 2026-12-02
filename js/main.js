(function () {
  const video = document.getElementById("video");
  const canvas = document.getElementById("overlay");
  const ctx = canvas.getContext("2d");
  const hint = document.getElementById("permission-hint");
  const videoWrap = document.getElementById("videoWrap");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const sideLeftBtn = document.getElementById("sideLeftBtn");
  const sideRightBtn = document.getElementById("sideRightBtn");

  const tabCircleBtn = document.getElementById("tabCircleBtn");
  const tabGestureBtn = document.getElementById("tabGestureBtn");

  const startBtn = document.getElementById("startBtn");
  const runStatusPill = document.getElementById("runStatusPill");
  const runStatusText = document.getElementById("runStatusText");
  const rootSelect = document.getElementById("rootSelect");
  const scaleSelect = document.getElementById("scaleSelect");
  const octaveSelect = document.getElementById("octaveSelect");
  const applyKeyBtn = document.getElementById("applyKeyBtn");
  const wheelFieldset = document.getElementById("wheelFieldset");
  const chordBuilderFieldset = document.getElementById("chordBuilderFieldset");
  const instrumentSelect = document.getElementById("instrumentSelect");
  const gRootSelect = document.getElementById("gRootSelect");
  const gInstrumentSelect = document.getElementById("gInstrumentSelect");
  const masterVolumeSlider = document.getElementById("masterVolumeSlider");
  const smoothSlider = document.getElementById("smoothSlider");
  const chordSearchInput = document.getElementById("chordSearchInput");
  const chordSearchResults = document.getElementById("chordSearchResults");
  const builtChordsList = document.getElementById("builtChordsList");
  const clearBuiltBtn = document.getElementById("clearBuiltBtn");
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
    opt.textContent = dualNoteName(n);
    if (n === "C") opt.selected = true;
    rootSelect.appendChild(opt);

    const gOpt = opt.cloneNode(true);
    gRootSelect.appendChild(gOpt);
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

  let calibration = { open: 2.0, closed: 1.3 };
  let smoothedOpenness = 0;
  let smoothedAngleIndex = -1;
  let lastActiveIndex = -1;
  let lastHandSeenAt = 0;
  let wheelSource = { mode: "key", root: "C", scale: "major" };
  let wheelSide = "right";
  let builtChords = [];
  const chordCatalog = buildChordCatalog();

  function setActiveSection(section) {
    wheelFieldset.classList.toggle("collapsed", section !== "wheel");
    chordBuilderFieldset.classList.toggle("collapsed", section !== "builder");
  }
  wheelFieldset.querySelector(".legend").addEventListener("click", () => setActiveSection("wheel"));
  chordBuilderFieldset.querySelector(".legend").addEventListener("click", () => setActiveSection("builder"));
  setActiveSection("wheel");

  function rebuildWheel() {
    const octave = Number(octaveSelect.value);
    if (wheelSource.mode === "key") {
      wheel.setChords(buildDiatonicWheel(wheelSource.root, wheelSource.scale, octave));
    }
    // "builder" mode ignores the shared octave selector — each chord carries its own.
  }

  function rebuildBuilderWheel() {
    const chords = builtChords.map((c) => parseChordSymbol(c.symbol, c.octave)).filter(Boolean);
    if (chords.length >= 1) wheel.setChords(chords);
  }

  function renderChordSearchResults() {
    const query = chordSearchInput.value.trim().toLowerCase();
    chordSearchResults.innerHTML = "";
    if (!query) {
      chordSearchResults.hidden = true;
      return;
    }

    const matches = chordCatalog
      .map((c) => {
        const symbolLower = c.symbol.toLowerCase();
        const nameLower = `${c.root} ${c.name}`.toLowerCase();
        let rank = -1;
        if (symbolLower === query) rank = 0;
        else if (symbolLower.startsWith(query)) rank = 1;
        else if (symbolLower.includes(query)) rank = 2;
        else if (nameLower.includes(query)) rank = 3;
        return rank === -1 ? null : { ...c, rank };
      })
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank || a.symbol.length - b.symbol.length)
      .slice(0, 12);

    if (matches.length === 0) {
      chordSearchResults.hidden = true;
      return;
    }

    matches.forEach((c) => {
      const row = document.createElement("div");
      row.className = "chord-search-result";
      const symbolEl = document.createElement("span");
      const suffix = c.symbol.slice(c.root.length);
      symbolEl.textContent = `${dualNoteName(c.root)}${suffix}`;
      const nameEl = document.createElement("span");
      nameEl.className = "quality-name";
      nameEl.textContent = c.name;
      row.appendChild(symbolEl);
      row.appendChild(nameEl);
      row.addEventListener("click", () => addBuiltChord(c.symbol));
      chordSearchResults.appendChild(row);
    });
    chordSearchResults.hidden = false;
  }

  function addBuiltChord(symbol) {
    builtChords.push({ symbol, octave: 4 });
    chordSearchInput.value = "";
    chordSearchResults.hidden = true;
    chordSearchResults.innerHTML = "";
    wheelSource = { mode: "builder" };
    setActiveSection("builder");
    renderBuiltChords();
    rebuildBuilderWheel();
  }

  let dragFromIndex = -1;

  function renderBuiltChords() {
    builtChordsList.innerHTML = "";
    builtChords.forEach((chord, i) => {
      const row = document.createElement("div");
      row.className = "built-chord-row";
      row.draggable = true;

      const handle = document.createElement("span");
      handle.className = "drag-handle";
      handle.setAttribute("aria-hidden", "true");
      handle.innerHTML =
        '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.5"></circle><circle cx="9" cy="12" r="1.5"></circle><circle cx="9" cy="18" r="1.5"></circle><circle cx="15" cy="6" r="1.5"></circle><circle cx="15" cy="12" r="1.5"></circle><circle cx="15" cy="18" r="1.5"></circle></svg>';
      row.appendChild(handle);

      const label = document.createElement("span");
      label.className = "chord-label";
      label.textContent = chord.symbol;
      row.appendChild(label);

      const octSelect = document.createElement("select");
      for (let o = 1; o <= 7; o++) {
        const opt = document.createElement("option");
        opt.value = o;
        opt.textContent = o;
        if (o === chord.octave) opt.selected = true;
        octSelect.appendChild(opt);
      }
      octSelect.addEventListener("change", () => {
        chord.octave = Number(octSelect.value);
        rebuildBuilderWheel();
      });
      row.appendChild(octSelect);

      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", () => {
        builtChords.splice(i, 1);
        renderBuiltChords();
        rebuildBuilderWheel();
      });
      row.appendChild(removeBtn);

      row.addEventListener("dragstart", () => {
        dragFromIndex = i;
        row.classList.add("dragging");
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("dragging");
      });
      row.addEventListener("dragover", (e) => {
        e.preventDefault();
        row.classList.add("drag-over");
      });
      row.addEventListener("dragleave", () => {
        row.classList.remove("drag-over");
      });
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("drag-over");
        if (dragFromIndex === -1 || dragFromIndex === i) return;
        const [moved] = builtChords.splice(dragFromIndex, 1);
        builtChords.splice(i, 0, moved);
        dragFromIndex = -1;
        renderBuiltChords();
        rebuildBuilderWheel();
      });

      builtChordsList.appendChild(row);
    });
  }

  chordSearchInput.addEventListener("input", renderChordSearchResults);

  chordSearchInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();

    const raw = chordSearchInput.value.trim();
    const match = raw.match(/^([A-Ga-g])([#b]?)(.*)$/);
    if (match) {
      const quality = match[3].trim();
      if (CHORD_INTERVALS.hasOwnProperty(quality)) {
        addBuiltChord(`${match[1].toUpperCase()}${match[2]}${quality}`);
        return;
      }
    }

    // Not a recognized chord as typed — fall back to the top search result, if any.
    const firstRow = chordSearchResults.querySelector(".chord-search-result");
    if (firstRow) firstRow.click();
  });
  clearBuiltBtn.addEventListener("click", () => {
    builtChords = [];
    renderBuiltChords();
  });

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

  function setWheelSide(side) {
    wheelSide = side;
    sideLeftBtn.classList.toggle("active", side === "left");
    sideRightBtn.classList.toggle("active", side === "right");
  }
  sideLeftBtn.addEventListener("click", () => setWheelSide("left"));
  sideRightBtn.addEventListener("click", () => setWheelSide("right"));

  document.addEventListener("fullscreenchange", () => {
    const isFullscreen = document.fullscreenElement === videoWrap;
    fullscreenBtn.setAttribute("aria-label", isFullscreen ? "Exit fullscreen" : "Enter fullscreen");
    fullscreenBtn.title = isFullscreen ? "Exit fullscreen" : "Fullscreen";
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
    rebuildWheel();
  });

  octaveSelect.addEventListener("change", rebuildWheel);

  instrumentSelect.addEventListener("change", () => {
    audio.setInstrument(instrumentSelect.value);
    gInstrumentSelect.value = instrumentSelect.value;
  });
  gInstrumentSelect.addEventListener("change", () => {
    audio.setInstrument(gInstrumentSelect.value);
    instrumentSelect.value = gInstrumentSelect.value;
  });
  smoothSlider.addEventListener("input", () => audio.setSmoothing(20 + Number(smoothSlider.value) * 4));
  audio.setSmoothing(20 + Number(smoothSlider.value) * 4);

  let currentMode = "circle";
  function setMode(mode) {
    if (mode === currentMode) return;
    currentMode = mode;
    document.body.classList.toggle("mode-gesture", mode === "gesture");
    tabCircleBtn.classList.toggle("active", mode === "circle");
    tabGestureBtn.classList.toggle("active", mode === "gesture");
    audio.stopChord();
    audio.setVolume(0);
    if (mode === "gesture") {
      GestureMode.activate();
    } else {
      GestureMode.deactivate(audio);
    }
  }
  tabCircleBtn.addEventListener("click", () => setMode("circle"));
  tabGestureBtn.addEventListener("click", () => setMode("gesture"));
  GestureMode.init();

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

    if (currentMode === "gesture") {
      GestureMode.update(result.hands || [], audio, masterVolumeSlider);
      return;
    }

    if (!result.detected) {
      wheel.draw(ctx, canvas.width, canvas.height, -1, wheelSide);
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
    const rawIndex = wheel.indexAt(px, py, canvas.width, canvas.height, wheelSide);

    if (rawIndex !== -1) {
      smoothedAngleIndex = rawIndex;
    }
    const activeIndex = smoothedAngleIndex;

    wheel.draw(ctx, canvas.width, canvas.height, activeIndex, wheelSide);
    drawFingerMarker(px, py);

    const volume = opennessToVolume(smoothedOpenness) * (Number(masterVolumeSlider.value) / 100);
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
      runStatusPill.classList.add("running");
      runStatusText.textContent = "Running";
    } catch (err) {
      console.error(err);
      startBtn.disabled = false;
      startBtn.textContent = "Start Camera";
      statusLine.textContent = `Error: ${err.message || err}`;
    }
  });
})();
