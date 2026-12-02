// Draws the chord wheel on a canvas and maps an (x, y) point to a wedge index.
// Wedges get a dark backing + outlined labels so they stay legible over any
// busy live-camera background, not just a plain studio backdrop.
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
  // `side` ("left" | "right") only takes effect while fullscreen — in the
  // normal windowed view the wheel always stays centered.
  layout(width, height, fullscreen, side) {
    const cx = fullscreen ? width * (side === "left" ? 0.28 : 0.72) : width / 2;
    const cy = height / 2;
    let radius = Math.min(width, height) * 0.42;
    radius = Math.min(radius, cx * 0.92, (width - cx) * 0.92, cy * 0.92);
    return { cx, cy, radius };
  }

  indexAt(x, y, width, height, fullscreen, side) {
    if (this.chords.length === 0) return -1;
    const { cx, cy, radius } = this.layout(width, height, fullscreen, side);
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

  draw(ctx, width, height, activeIndex, fullscreen, side) {
    this.activeIndex = activeIndex;
    const { cx, cy, radius } = this.layout(width, height, fullscreen, side);
    const n = this.chords.length;
    if (n === 0) return;

    const segment = (2 * Math.PI) / n;
    const startAngle = -Math.PI / 2;

    // Outer ring so the wheel reads as one solid shape against any backdrop.
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 2, 0, 2 * Math.PI);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(248, 250, 252, 0.55)";
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const a0 = startAngle + i * segment;
      const a1 = a0 + segment;
      const isActive = i === activeIndex;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, a0, a1);
      ctx.closePath();
      ctx.fillStyle = isActive ? "rgba(217, 119, 6, 0.9)" : "rgba(15, 23, 42, 0.62)";
      ctx.fill();
      ctx.lineWidth = isActive ? 4 : 1.5;
      ctx.strokeStyle = isActive ? "#fef3c7" : "rgba(248, 250, 252, 0.3)";
      ctx.stroke();

      const mid = a0 + segment / 2;
      const labelRadius = radius * 0.68;
      const lx = cx + Math.cos(mid) * labelRadius;
      const ly = cy + Math.sin(mid) * labelRadius;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(-1, 1); // un-mirror text since the canvas itself is CSS-mirrored
      ctx.font = isActive
        ? "bold 26px Righteous, sans-serif"
        : "bold 19px Righteous, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      // Outline the text first so it stays readable over any video content.
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.lineWidth = isActive ? 6 : 4.5;
      ctx.strokeStyle = "rgba(10, 12, 20, 0.95)";
      ctx.strokeText(this.chords[i].label, 0, 0);
      ctx.fillStyle = isActive ? "#fffdf5" : "#f8fafc";
      ctx.fillText(this.chords[i].label, 0, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.15, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(248, 250, 252, 0.5)";
    ctx.stroke();
  }
}
