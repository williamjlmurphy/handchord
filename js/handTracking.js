// Wraps MediaPipe Hands: emits index-fingertip position plus a hand-openness
// metric that is roughly scale/rotation invariant (used by the Circle mode),
// and a per-hand finger count + handedness for both hands (used by Gesture mode).
const FINGER_TIPS = [4, 8, 12, 16, 20];
const FINGER_PIPS = [3, 6, 10, 14, 18];
const WRIST = 0;
const PALM_REF = 9; // middle finger MCP, used as a size reference

class HandTracker {
  constructor({ videoEl, onResults }) {
    this.videoEl = videoEl;
    this.onResults = onResults;
    this.camera = null;

    this.hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6,
    });
    this.hands.onResults((results) => this._handleResults(results));
  }

  async start() {
    this.camera = new Camera(this.videoEl, {
      onFrame: async () => {
        await this.hands.send({ image: this.videoEl });
      },
      width: 640,
      height: 480,
    });
    await this.camera.start();
  }

  _handleResults(results) {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      this.onResults({ detected: false, hands: [] });
      return;
    }

    const hands = results.multiHandLandmarks.map((landmarks, i) => {
      const handedness =
        (results.multiHandedness && results.multiHandedness[i] && results.multiHandedness[i].label) || "Right";
      return {
        landmarks,
        handedness,
        fingerCount: HandTracker._countFingers(landmarks, handedness),
        tilt: HandTracker._tilt(landmarks),
      };
    });

    const primary = hands[0];
    const indexTip = primary.landmarks[8];
    const palmSize = HandTracker._dist(primary.landmarks[WRIST], primary.landmarks[PALM_REF]) || 1e-6;
    const spread =
      FINGER_TIPS.reduce((sum, i) => sum + HandTracker._dist(primary.landmarks[WRIST], primary.landmarks[i]), 0) /
      FINGER_TIPS.length;
    const openness = spread / palmSize;

    this.onResults({
      detected: true,
      indexTip: { x: indexTip.x, y: indexTip.y },
      openness,
      landmarks: primary.landmarks,
      hands,
    });
  }

  // Counts extended fingers (0-5) from one hand's 21 landmarks.
  static _countFingers(landmarks, handedness) {
    let count = 0;
    for (let i = 1; i < 5; i++) {
      const tip = landmarks[FINGER_TIPS[i]];
      const pip = landmarks[FINGER_PIPS[i]];
      if (tip.y < pip.y - 0.02) count++;
    }

    // Thumb extension is x-based rather than y-based; MediaPipe's handedness
    // label is from the camera's (mirrored) point of view.
    const thumbTip = landmarks[4];
    const thumbIp = landmarks[3];
    const dx = thumbTip.x - thumbIp.x;
    const thumbOut = handedness === "Left" ? dx > 0.025 : dx < -0.025;
    if (thumbOut) count++;

    return count;
  }

  // Wrist-roll tilt: compares the height of the pinky-side knuckle to the
  // index-side knuckle, normalized by hand size. Rolling the wrist one way
  // lowers the pinky knuckle relative to the index knuckle (positive), and
  // the other way raises it (negative); ~0 when held flat to the camera.
  static _tilt(landmarks) {
    const indexMcp = landmarks[5];
    const pinkyMcp = landmarks[17];
    const handSize = HandTracker._dist(landmarks[WRIST], landmarks[PALM_REF]) || 1e-6;
    return (pinkyMcp.y - indexMcp.y) / handSize;
  }

  static _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  }
}
