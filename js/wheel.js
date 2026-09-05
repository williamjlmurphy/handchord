// Draws the chord wheel on a canvas and maps an (x, y) point to a wedge index.
class ChordWheel {
  constructor(chords) {
    this.chords = chords;
    this.activeIndex = -1;
  }

  setChords(chords) {
    this.chords = chords;
    this.activeIndex = -1;
  }

  // Returns { cx, cy, radius } for hit-testing, matching the draw layout.
  // rightAligned shifts the wheel toward the right side of the frame
  // (used in fullscreen, where the video fills the whole screen).
  layout(width, height, rightAligned) {
    const cx = rightAligned ? width * 0.72 : width / 2;
    const cy = height / 2;
    let radius = Math.min(width, height) * 0.42;
    radius = Math.min(radius, cx * 0.92, (width - cx) * 0.92, cy * 0.92);
    return { cx, cy, radius };
  }

  indexAt(x, y, width, height, rightAligned) {
    if (this.chords.length === 0) return -1;
    const { cx, cy, radius } = this.layout(width, height, rightAligned);
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > radius * 1.35 || dist < radius * 0.15) return -1;

    let angle = Math.atan2(dy, dx); // -PI..PI, 0 = pointing right
    angle -= -Math.PI / 2; // rotate so index 0 starts at the top
    angle = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    const segment = (2 * Math.PI) / this.chords.length;
    return Math.floor(angle / segment) % this.chords.length;
  }

  draw(ctx, width, height, activeIndex, rightAligned) {
    this.activeIndex = activeIndex;
    const { cx, cy, radius } = this.layout(width, height, rightAligned);
    const n = this.chords.length;
    if (n === 0) return;

    const segment = (2 * Math.PI) / n;
    const startAngle = -Math.PI / 2;

    for (let i = 0; i < n; i++) {
      const a0 = startAngle + i * segment;
      const a1 = a0 + segment;
      const isActive = i === activeIndex;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, a0, a1);
      ctx.closePath();
      ctx.fillStyle = isActive ? "rgba(124, 92, 255, 0.55)" : "rgba(255, 255, 255, 0.08)";
      ctx.fill();
      ctx.lineWidth = isActive ? 3 : 1.5;
      ctx.strokeStyle = isActive ? "#34d1a5" : "rgba(255, 255, 255, 0.25)";
      ctx.stroke();

      const mid = a0 + segment / 2;
      const labelRadius = radius * 0.68;
      const lx = cx + Math.cos(mid) * labelRadius;
      const ly = cy + Math.sin(mid) * labelRadius;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(-1, 1); // un-mirror text since the canvas itself is CSS-mirrored
      ctx.fillStyle = isActive ? "#ffffff" : "rgba(255, 255, 255, 0.85)";
      ctx.font = isActive ? "bold 20px sans-serif" : "16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.chords[i].label, 0, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.14, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    ctx.fill();
  }
}
