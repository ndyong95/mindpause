// Subtle 2.5D Depth Parallax Controller (Mobile Gyroscope + PC Mouse)
// - Background stage shifts up to +/-14px
// - Foreground ambient canvas shifts opposite direction up to +/-22px
// - Smooth rAF linear interpolation (lerp 0.06), auto-pauses when tab is hidden
// - Respects prefers-reduced-motion and handles iOS Safari permission silently

const BG_MAX_PX = 14;
const FG_MAX_PX = 22;
const LERP_FACTOR = 0.06;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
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
    this.rafId = 0;
    this.isPaused = false;
    this.gyroActive = false;
    this.permissionRequested = false;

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

  _onPointerMove(e) {
    // Ignore touch pointer moves if gyroscope is already driving the view
    if (this.gyroActive && e.pointerType !== 'mouse') return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.targetX = clamp((e.clientX / w - 0.5) * 2, -1, 1);
    this.targetY = clamp((e.clientY / h - 0.5) * 2, -1, 1);
  }

  _onDeviceOrientation(e) {
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
    this.gyroActive = true;
    // Left-right tilt: +/-30deg -> [-1, 1]
    // Front-back tilt: centered around natural 45deg handheld viewing angle, +/-25deg -> [-1, 1]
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

    this.currentX += (this.targetX - this.currentX) * LERP_FACTOR;
    this.currentY += (this.targetY - this.currentY) * LERP_FACTOR;

    const rootStyle = document.documentElement.style;
    const bgX = (this.currentX * BG_MAX_PX).toFixed(2);
    const bgY = (this.currentY * BG_MAX_PX).toFixed(2);
    const fgX = (-this.currentX * FG_MAX_PX).toFixed(2);
    const fgY = (-this.currentY * FG_MAX_PX).toFixed(2);

    rootStyle.setProperty('--bg-px', `${bgX}px`);
    rootStyle.setProperty('--bg-py', `${bgY}px`);
    rootStyle.setProperty('--fg-px', `${fgX}px`);
    rootStyle.setProperty('--fg-py', `${fgY}px`);

    this.rafId = requestAnimationFrame(this._loop);
  }
}
