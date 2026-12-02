// Draws the chord wheel on a canvas and maps an (x, y) point to a wedge index.
// Visual style: a thin ring with faint spoke dividers and small rounded
// "pill" labels (rather than solid filled pie slices), so it reads as a
// light, minimal shape over the camera feed instead of a bulky disc.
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
    if (dist > radius * 1.35 || dist < radius * 0.2) return -1;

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
    const innerRadius = radius * 0.22;

    // Thin outer ring so the wheel still reads as one shape, without a solid fill.
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const a0 = startAngle + i * segment;
      const mid = a0 + segment / 2;
      const isActive = i === activeIndex;

      // Faint spoke divider at each wedge boundary.
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * innerRadius, cy + Math.sin(a0) * innerRadius);
      ctx.lineTo(cx + Math.cos(a0) * radius, cy + Math.sin(a0) * radius);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.stroke();

      const labelRadius = radius * 0.66;
      const lx = cx + Math.cos(mid) * labelRadius;
      const ly = cy + Math.sin(mid) * labelRadius;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(-1, 1); // un-mirror since the canvas itself is CSS-mirrored

      ctx.font = isActive
        ? "600 17px 'Space Grotesk', sans-serif"
        : "600 14px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const label = this.chords[i].label;
      const textWidth = ctx.measureText(label).width;
      const padX = isActive ? 14 : 10;
      const pillW = textWidth + padX * 2;
      const pillH = isActive ? 32 : 26;

      roundRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
      ctx.fillStyle = isActive ? "rgba(171, 132, 141, 0.96)" : "rgba(255, 255, 255, 0.88)";
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = isActive ? "rgba(255, 255, 255, 0.8)" : "rgba(29, 36, 33, 0.18)";
      ctx.stroke();

      ctx.fillStyle = isActive ? "#ffffff" : "#1d2421";
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    // Small center hub.
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.2, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(29, 36, 33, 0.22)";
    ctx.stroke();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
