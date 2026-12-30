export const MIN_STROKE_PX = 30;
const STROKE_COLOR = "#181818";
const STROKE_WIDTH = 3.5;

function clampUnit(value) {
  return Math.max(0, Math.min(1, value));
}

function getStrokeLengthPx(points, width, height) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = (points[i].x - points[i - 1].x) * width;
    const dy = (points[i].y - points[i - 1].y) * height;
    total += Math.hypot(dx, dy);
  }
  return total;
}

function tracePoints(ctx, points, width, height, upToCount) {
  const count = Math.min(points.length, upToCount);
  if (count === 0) {
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x * width, points[0].y * height);

  if (count === 1) {
    ctx.lineTo(points[0].x * width + 0.01, points[0].y * height);
    ctx.stroke();
    return;
  }

  for (let i = 1; i < count - 1; i += 1) {
    const currX = points[i].x * width;
    const currY = points[i].y * height;
    const nextX = points[i + 1].x * width;
    const nextY = points[i + 1].y * height;
    ctx.quadraticCurveTo(currX, currY, (currX + nextX) / 2, (currY + nextY) / 2);
  }

  const last = points[count - 1];
  ctx.lineTo(last.x * width, last.y * height);
  ctx.stroke();
}

export function drawStrokeOnCanvas(canvas, points, strokeWidth = STROKE_WIDTH) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const width = Math.max(0, rect.width);
  const height = Math.max(0, rect.height);
  if (width === 0 || height === 0) {
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = STROKE_COLOR;
  ctx.lineWidth = strokeWidth;
  ctx.clearRect(0, 0, width, height);

  if (Array.isArray(points) && points.length > 0) {
    tracePoints(ctx, points, width, height, points.length);
  }
}

export class LineCanvas {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.interactive = Boolean(options.interactive);
    this.onStrokeStart = options.onStrokeStart || (() => {});
    this.onStrokeComplete = options.onStrokeComplete || (() => {});
    this.onStrokeTooShort = options.onStrokeTooShort || (() => {});
    this.onStrokeCancel = options.onStrokeCancel || (() => {});

    this.points = [];
    this.displayWidth = 0;
    this.displayHeight = 0;
    this.activePointerId = null;
    this.locked = false;
    this.enabled = this.interactive;
    this.replayRafId = null;
    this.isReplaying = false;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleLostPointerCapture = this.handleLostPointerCapture.bind(this);
    this.handleResize = this.handleResize.bind(this);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(this.canvas);
    window.addEventListener("resize", this.handleResize);

    if (this.interactive) {
      this.canvas.addEventListener("pointerdown", this.handlePointerDown);
      this.canvas.addEventListener("pointermove", this.handlePointerMove);
      this.canvas.addEventListener("pointerup", this.handlePointerUp);
      this.canvas.addEventListener("pointercancel", this.handlePointerCancel);
      this.canvas.addEventListener("lostpointercapture", this.handleLostPointerCapture);
    }

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(0, rect.width);
    const height = Math.max(0, rect.height);
    if (width === 0 || height === 0) {
      return;
    }

    // Clamp DPR to keep memory reasonable on very high-density displays.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }

    this.displayWidth = width;
    this.displayHeight = height;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";
    this.ctx.strokeStyle = STROKE_COLOR;
    this.ctx.lineWidth = STROKE_WIDTH;

    if (!this.isReplaying) {
      this.redraw();
    }
  }

  handleResize() {
    this.resize();
  }

  clear() {
    this.stopReplay();
    this.points = [];
    this.activePointerId = null;
    this.locked = false;
    this.canvas.classList.remove("locked");
    this.ctx.clearRect(0, 0, this.displayWidth, this.displayHeight);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  getPoints() {
    return this.points.map((point) => ({ x: point.x, y: point.y }));
  }

  isDrawing() {
    return this.activePointerId !== null && !this.locked;
  }

  isLocked() {
    return this.locked;
  }

  discardActiveStroke() {
    if (this.activePointerId === null && this.locked) {
      return false;
    }
    const hadStroke = this.activePointerId !== null || this.points.length > 0;
    if (this.activePointerId !== null) {
      this.releasePointer(this.activePointerId);
      this.activePointerId = null;
    }
    this.points = [];
    this.redraw();
    return hadStroke;
  }

  hasValidStroke() {
    const width = this.displayWidth || 300;
    const height = this.displayHeight || 300;
    return this.points.length >= 2 && getStrokeLengthPx(this.points, width, height) >= MIN_STROKE_PX;
  }

  redraw(upToCount = this.points.length) {
    if (this.displayWidth === 0 || this.displayHeight === 0) {
      return;
    }
    this.ctx.clearRect(0, 0, this.displayWidth, this.displayHeight);
    tracePoints(this.ctx, this.points, this.displayWidth, this.displayHeight, upToCount);
  }

  renderStatic(points) {
    this.stopReplay();
    this.resize();
    this.points = points.map((point) => ({ x: point.x, y: point.y }));
    this.redraw();
  }

  stopReplay() {
    if (this.replayRafId !== null) {
      cancelAnimationFrame(this.replayRafId);
      this.replayRafId = null;
    }
    this.isReplaying = false;
  }

  replay(points, onComplete = () => {}) {
    this.stopReplay();
    this.resize();
    this.points = points.map((point) => ({ x: point.x, y: point.y }));

    if (this.points.length < 2) {
      this.redraw();
      onComplete();
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      this.redraw();
      onComplete();
      return;
    }

    const cumulative = [0];
    let total = 0;
    for (let i = 1; i < this.points.length; i += 1) {
      total += Math.hypot(
        this.points[i].x - this.points[i - 1].x,
        this.points[i].y - this.points[i - 1].y,
      );
      cumulative.push(total);
    }

    const durationMs = Math.max(850, Math.min(2600, total * 900));
    const startTime = performance.now();
    this.isReplaying = true;

    const step = (now) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / durationMs);
      const targetDistance = total * ratio;

      let i = 1;
      while (i < cumulative.length - 1 && cumulative[i] < targetDistance) {
        i += 1;
      }

      const partialPoints = this.points.slice(0, i);
      const segStart = cumulative[i - 1];
      const segEnd = cumulative[i];
      const segLength = segEnd - segStart;
      if (segLength > 0) {
        const t = Math.max(0, Math.min(1, (targetDistance - segStart) / segLength));
        const a = this.points[i - 1];
        const b = this.points[i];
        partialPoints.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      } else {
        partialPoints.push(this.points[i]);
      }

      this.ctx.clearRect(0, 0, this.displayWidth, this.displayHeight);
      tracePoints(this.ctx, partialPoints, this.displayWidth, this.displayHeight, partialPoints.length);

      if (ratio < 1) {
        this.replayRafId = requestAnimationFrame(step);
      } else {
        this.replayRafId = null;
        this.isReplaying = false;
        this.redraw();
        onComplete();
      }
    };

    this.replayRafId = requestAnimationFrame(step);
  }

  lock() {
    if (this.activePointerId !== null) {
      this.releasePointer(this.activePointerId);
      this.activePointerId = null;
    }
    this.locked = true;
    this.canvas.classList.add("locked");
    this.redraw();
    return this.getPoints();
  }

  toNormalizedPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return null;
    }
    return {
      x: clampUnit((event.clientX - rect.left) / rect.width),
      y: clampUnit((event.clientY - rect.top) / rect.height),
    };
  }

  releasePointer(pointerId) {
    try {
      if (this.canvas.hasPointerCapture(pointerId)) {
        this.canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore release errors when the browser already dropped capture.
    }
  }

  handlePointerDown(event) {
    if (!this.enabled || this.locked) {
      return;
    }
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }
    // Track only the first active pointer so extra fingers cannot disturb the stroke.
    if (this.activePointerId !== null) {
      return;
    }

    this.resize();
    const point = this.toNormalizedPoint(event);
    if (!point) {
      return;
    }

    event.preventDefault();
    this.activePointerId = event.pointerId;
    this.points = [point];

    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Some synthetic or legacy environments skip pointer capture.
    }

    this.redraw();
    this.onStrokeStart();
  }

  handlePointerMove(event) {
    if (event.pointerId !== this.activePointerId || this.locked) {
      return;
    }

    const point = this.toNormalizedPoint(event);
    if (!point) {
      return;
    }

    event.preventDefault();
    const last = this.points[this.points.length - 1];
    const minDelta = 0.75 / Math.max(this.displayWidth, this.displayHeight, 1);
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < minDelta) {
      return;
    }

    this.points.push(point);
    this.redraw();
  }

  handlePointerUp(event) {
    if (event.pointerId !== this.activePointerId || this.locked) {
      return;
    }

    const point = this.toNormalizedPoint(event);
    if (point) {
      this.points.push(point);
    }

    this.releasePointer(event.pointerId);
    this.activePointerId = null;

    const lengthPx = getStrokeLengthPx(this.points, this.displayWidth, this.displayHeight);
    if (lengthPx < MIN_STROKE_PX) {
      this.points = [];
      this.redraw();
      this.onStrokeTooShort();
      return;
    }

    this.locked = true;
    this.canvas.classList.add("locked");
    this.redraw();
    this.onStrokeComplete(this.getPoints());
  }

  handlePointerCancel(event) {
    if (event.pointerId !== this.activePointerId) {
      return;
    }

    this.releasePointer(event.pointerId);
    this.activePointerId = null;

    if (!this.locked) {
      this.points = [];
      this.redraw();
      this.onStrokeCancel();
    }
  }

  handleLostPointerCapture(event) {
    if (event.pointerId !== this.activePointerId) {
      return;
    }

    this.activePointerId = null;
    if (!this.locked) {
      this.points = [];
      this.redraw();
      this.onStrokeCancel();
    }
  }
}
