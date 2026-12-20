// Subtle 2.5D Depth Parallax Controller (Mobile Gyroscope + PC Mouse)
// - Background stage shifts up to +/-14px with minimum scale 1.08 (zero edge gaps)
// - Foreground ambient canvas shifts opposite direction up to +/-22px
// - Supports first-person entry zoom (1.08 -> 1.15 -> 1.08) with dampened shift
// - Smooth rAF linear interpolation (lerp 0.06), auto-pauses when tab is hidden
// - Respects prefers-reduced-motion and handles iOS Safari permission silently

const BG_MAX_PX = 14;
const FG_MAX_PX = 22;
const BASE_BG_SCALE = 1.08;
const PEAK_BG_SCALE = 1.15;
const LERP_FACTOR = 0.06;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export class ParallaxController {
  constructor() {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.targetX = 0;
    this.targetY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.currentScale = BASE_BG_SCALE;
    this.currentDamp = 1;
    this.entryZoom = null; // { startTime, durationMs }

    this.rafId = 0;
    this.isPaused = false;
    this.gyroActive = false;
    this.permissionRequested = false;

    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--bg-scale', String(BASE_BG_SCALE));
    }

    if (this.reducedMotion) return;

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onDeviceOrientation = this._onDeviceOrientation.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    this._loop = this._loop.bind(this);

    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    // Non-iOS devices can bind deviceorientation immediately
    if (
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission !== 'function'
    ) {
      window.addEventListener('deviceorientation', this._onDeviceOrientation, { passive: true });
    }

    if (!document.hidden) {
      this._loop();
    } else {
      this.isPaused = true;
    }
  }

  // Call once inside a user tap/click gesture for iOS Safari gyroscope support
  requestMotionPermission() {
    if (this.reducedMotion || this.permissionRequested) return;
    this.permissionRequested = true;

    if (
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission === 'function'
    ) {
      try {
        window.DeviceOrientationEvent.requestPermission()
          .then((res) => {
            if (res === 'granted') {
              window.addEventListener('deviceorientation', this._onDeviceOrientation, { passive: true });
            }
          })
          .catch(() => {});
      } catch {}
    }
  }

  // Smooth first-person step-in zoom: 1.08 -> 1.15 -> 1.08 with dampened shift
  triggerEntryZoom(durationMs = 1650) {
    if (this.reducedMotion) return;
    this.entryZoom = {
      startTime: performance.now(),
      durationMs: Math.max(400, durationMs),
    };
  }

  // Smoothly return scale & parallax damping back to resting state on skip
  cancelEntryZoom() {
    this.entryZoom = null;
  }

  _onPointerMove(e) {
    if (this.gyroActive && e.pointerType !== 'mouse') return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.targetX = clamp((e.clientX / w - 0.5) * 2, -1, 1);
    this.targetY = clamp((e.clientY / h - 0.5) * 2, -1, 1);
  }

  _onDeviceOrientation(e) {
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
    this.gyroActive = true;
    this.targetX = clamp(e.gamma / 30, -1, 1);
    this.targetY = clamp((e.beta - 45) / 25, -1, 1);
  }

  _onVisibilityChange() {
    if (document.hidden) {
      this.isPaused = true;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else if (this.isPaused) {
      this.isPaused = false;
      if (!this.rafId) {
        this._loop();
      }
    }
  }

  _loop() {
    if (this.isPaused) {
      this.rafId = 0;
      return;
    }

    let desiredScale = BASE_BG_SCALE;
    let desiredDamp = 1;

    if (this.entryZoom) {
      const elapsed = performance.now() - this.entryZoom.startTime;
      const p = clamp(elapsed / this.entryZoom.durationMs, 0, 1);
      // Rise gently 0 -> 0.52 (peak 1.15), then settle 0.52 -> 1.0 (back to 1.08)
      const curve = p <= 0.52 ? easeInOutSine(p / 0.52) : easeInOutSine(1 - (p - 0.52) / 0.48);
      desiredScale = BASE_BG_SCALE + (PEAK_BG_SCALE - BASE_BG_SCALE) * curve;
      desiredDamp = 1 - 0.65 * curve; // 0.35x shift at peak, smoothly returning to 1.0x
      if (p >= 1) {
        this.entryZoom = null;
      }
    }

    // Smoothly track both entry zoom and cancel recovery
    this.currentScale += (desiredScale - this.currentScale) * 0.14;
    this.currentDamp += (desiredDamp - this.currentDamp) * 0.12;

    this.currentX += (this.targetX - this.currentX) * LERP_FACTOR;
    this.currentY += (this.targetY - this.currentY) * LERP_FACTOR;

    const rootStyle = document.documentElement.style;
    const bgX = (this.currentX * BG_MAX_PX * this.currentDamp).toFixed(2);
    const bgY = (this.currentY * BG_MAX_PX * this.currentDamp).toFixed(2);
    const fgX = (-this.currentX * FG_MAX_PX * this.currentDamp).toFixed(2);
    const fgY = (-this.currentY * FG_MAX_PX * this.currentDamp).toFixed(2);

    rootStyle.setProperty('--bg-px', `${bgX}px`);
    rootStyle.setProperty('--bg-py', `${bgY}px`);
    rootStyle.setProperty('--bg-scale', this.currentScale.toFixed(4));
    rootStyle.setProperty('--fg-px', `${fgX}px`);
    rootStyle.setProperty('--fg-py', `${fgY}px`);

    this.rafId = requestAnimationFrame(this._loop);
  }
}
