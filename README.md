# HandChord

**Live demo: [williamjlmurphy.github.io/handchord](https://williamjlmurphy.github.io/handchord/)**

A browser-based hand-tracked chord wheel. Point your index finger at a chord
on the wheel to select it, open your hand to bring up the volume, and close
your fist to mute — all tracked live from your webcam, entirely client-side.

## How it works

- **Hand tracking**: [MediaPipe Hands](https://google.github.io/mediapipe/solutions/hands) runs
  in the browser and returns 21 hand landmarks per frame.
- **Chord selection**: the angle from the wheel's center to your index
  fingertip picks which wedge (chord) is active.
- **Volume**: an "openness" metric — average fingertip distance from the
  wrist, normalized by palm size so it works at any distance from the camera —
  is calibrated between your closed fist and open hand, then mapped to
  playback volume.
- **Audio**: chords are synthesized live with [Tone.js](https://tonejs.github.io/), through a
  shared chorus + reverb chain for a fuller, more spacious sound. Pick from plain waveforms
  (triangle, sine, sawtooth, square) or richer presets (String Ensemble, Warm Pad, Bell, Organ)
  in the Instrument menu.

## Running it

Easiest: just open the live demo above — no download or setup needed.

To run it locally instead: this is a static site with no build step, but browsers only grant camera
access on `localhost` or HTTPS, so open it through a local server rather than
as a `file://` URL. For example:

```sh
cd handchord
python3 -m http.server 8000
# then open http://localhost:8000 in your browser
```

Click **Start Camera**, grant camera permission, then:

1. Pick a key/scale (or type your own comma-separated chord list) and click
   **Use key** / **Use custom chords**.
2. Show the camera an open hand and click **Set Open**, then a fist and click
   **Set Closed**, to calibrate volume to your hand and distance from the
   camera.
3. Move your index finger around the wheel to change chords; open and close
   your hand to control volume.
4. In fullscreen (the expand icon on the video), use the left/right arrow
   icons to pin the wheel to whichever side of the screen suits your setup.

## Files

- `index.html` / `style.css` — layout and styling
- `js/chordTheory.js` — chord-symbol parsing and diatonic wheel generation
- `js/wheel.js` — wheel drawing and finger-to-wedge hit testing
- `js/audioEngine.js` — Tone.js synth wrapper (chord playback + volume)
- `js/handTracking.js` — MediaPipe Hands wrapper (fingertip position + openness)
- `js/main.js` — wires the UI, tracking, wheel, and audio together
