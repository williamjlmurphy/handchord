// Wraps MediaPipe Hands: emits index-fingertip position plus a hand-openness
// metric that is roughly scale/rotation invariant.
const FINGER_TIPS = [4, 8, 12, 16, 20];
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
      maxNumHands: 1,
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
      this.onResults({ detected: false });
      return;
    }

    const landmarks = results.multiHandLandmarks[0];
    const indexTip = landmarks[8];

    const palmSize = HandTracker._dist(landmarks[WRIST], landmarks[PALM_REF]) || 1e-6;
    const spread =
      FINGER_TIPS.reduce((sum, i) => sum + HandTracker._dist(landmarks[WRIST], landmarks[i]), 0) /
      FINGER_TIPS.length;
    const openness = spread / palmSize;

    this.onResults({
      detected: true,
      indexTip: { x: indexTip.x, y: indexTip.y },
      openness,
      landmarks,
    });
  }

  static _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  }
}
