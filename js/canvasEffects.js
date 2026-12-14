// Live Atmospheric Presence Canvas (60fps):
// Renders space-specific living environment layers (drifting mist, campfire embers,
// cathedral god rays + golden dust, gentle rain) plus Ambient Presence lights and Burn burst.

export class AmbientCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.color = 'rgba(134, 239, 172, 0.72)';
    this.atmosphere = 'nature'; // 'nature' | 'buddhism' | 'christian' | 'catholic' | 'zen'
    this.rainIntensity = 0; // 0 = off, 1 = soft rain during heavy/rest actions

    this.particles = [];
    this.mistClouds = [];
    this.embers = [];
    this.rainDrops = [];
    this.burstParticles = [];
    this.time = 0;
    this.rafId = 0;
    this.isPaused = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => this._handleVisibility());
    this._initLayers();
    if (!document.hidden) {
      this._loop();
    } else {
      this.isPaused = true;
    }
  }

  _handleVisibility() {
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

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setColor(color) {
    this.color = color;
  }

  setAtmosphere(assetKey) {
    if (assetKey === 'stoic') this.atmosphere = 'nature';
    else this.atmosphere = assetKey || 'nature';
  }

  setRain(enabled) {
    this.rainIntensity = enabled ? 1 : 0;
  }

  _initLayers() {
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Ambient Presence lights (26 soft floating motes)
    this.particles = Array.from({ length: 26 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 2.3 + 1.0,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -(Math.random() * 0.26 + 0.07),
      phase: Math.random() * Math.PI * 2,
    }));

    // 2. Drifting mist clouds (slow horizontal flow)
    this.mistClouds = Array.from({ length: 7 }, (_, i) => ({
      x: (w / 6) * i + Math.random() * 160,
      y: h * (0.45 + Math.random() * 0.45),
      rx: Math.max(220, w * (0.28 + Math.random() * 0.22)),
      ry: 70 + Math.random() * 75,
      vx: 0.14 + Math.random() * 0.18,
      alpha: 0.045 + Math.random() * 0.045,
    }));

    // 3. Campfire embers rising softly from lower center (Nature / Stoic)
    this.embers = Array.from({ length: 22 }, () => this._spawnEmber(true));

    // 4. Gentle rain streaks (activated softly on rain/heavy moods)
    this.rainDrops = Array.from({ length: 48 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 14 + Math.random() * 18,
      speed: 5.5 + Math.random() * 3.5,
      alpha: 0.08 + Math.random() * 0.1,
    }));
  }

  _spawnEmber(randomY = false) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    return {
      x: w * 0.42 + (Math.random() - 0.5) * Math.min(260, w * 0.35),
      y: randomY ? h * (0.55 + Math.random() * 0.42) : h * (0.8 + Math.random() * 0.15),
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.35 + Math.random() * 0.65),
      r: 1.1 + Math.random() * 2.0,
      life: randomY ? Math.random() : 1.0,
      decay: 0.0025 + Math.random() * 0.003,
      wobble: Math.random() * Math.PI * 2,
    };
  }

  triggerBurnBurst(accentHex = '#fb923c') {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height * 0.46;
    for (let i = 0; i < 65; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3.8 + 0.8;
      this.burstParticles.push({
        x: cx + (Math.random() - 0.5) * 220,
        y: cy + (Math.random() - 0.5) * 80,
        vx: Math.cos(angle) * speed * 0.6,
        vy: -Math.abs(Math.sin(angle) * speed) - 1.4,
        r: Math.random() * 3.4 + 1.2,
        life: 1.0,
        decay: Math.random() * 0.014 + 0.008,
        color: i % 3 === 0 ? '#fde68a' : accentHex,
      });
    }
  }

  _drawMist(ctx, w, h, rgbStr, mult = 1.0) {
    for (const m of this.mistClouds) {
      m.x += m.vx;
      if (m.x - m.rx > w + 40) {
        m.x = -m.rx - 40;
      }
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(1, m.ry / m.rx);
      const grad = ctx.createRadialGradient(0, 0, m.rx * 0.08, 0, 0, m.rx);
      grad.addColorStop(0, `rgba(${rgbStr}, ${(m.alpha * mult).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgbStr}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawGodRays(ctx, w, h, rgbStr) {
    const pulse = 0.55 + ((Math.sin(this.time * 0.012) + 1) / 2) * 0.45;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const startX = w * (0.18 + i * 0.24);
      const grad = ctx.createLinearGradient(startX, 0, startX + w * 0.26, h * 0.88);
      grad.addColorStop(0, `rgba(${rgbStr}, ${(0.075 * pulse).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${rgbStr}, ${(0.03 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgbStr}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX + w * 0.12, 0);
      ctx.lineTo(startX + w * 0.42, h);
      ctx.lineTo(startX + w * 0.16, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawEmbers(ctx) {
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.wobble += 0.03;
      e.x += e.vx + Math.sin(e.wobble) * 0.25;
      e.y += e.vy;
      e.life -= e.decay;
      if (e.life <= 0 || e.y < this.canvas.height * 0.18) {
        this.embers[i] = this._spawnEmber(false);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, e.life) * 0.85;
      ctx.fillStyle = e.life > 0.5 ? '#fde68a' : '#fb923c';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#f97316';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (0.5 + e.life * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawRain(ctx, w, h) {
    if (this.rainIntensity <= 0) return;
    ctx.save();
    ctx.lineWidth = 1;
    for (const d of this.rainDrops) {
      d.x -= 0.7;
      d.y += d.speed;
      if (d.y > h + 20) {
        d.y = -20;
        d.x = Math.random() * (w + 60);
      }
      ctx.strokeStyle = `rgba(210, 232, 245, ${d.alpha})`;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 2.5, d.y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _loop() {
    if (this.isPaused) {
      this.rafId = 0;
      return;
    }
    this.time += 1;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Space-specific living atmosphere
    if (this.atmosphere === 'nature') {
      this._drawMist(ctx, w, h, '200, 230, 215', 0.9);
      this._drawEmbers(ctx);
      this._drawRain(ctx, w, h);
    } else if (this.atmosphere === 'buddhism') {
      this._drawMist(ctx, w, h, '255, 250, 240', 1.45);
    } else if (this.atmosphere === 'christian') {
      this._drawGodRays(ctx, w, h, '253, 224, 150');
    } else if (this.atmosphere === 'catholic') {
      this._drawGodRays(ctx, w, h, '220, 200, 165');
      this._drawMist(ctx, w, h, '165, 190, 230', 0.55);
    } else if (this.atmosphere === 'zen') {
      this._drawMist(ctx, w, h, '225, 218, 205', 0.85);
    }

    // 2. Ambient Presence floating lights
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.phase += 0.015;
      if (p.y < -12) {
        p.y = h + 12;
        p.x = Math.random() * w;
      }
      if (p.x < -12) p.x = w + 12;
      if (p.x > w + 12) p.x = -12;

      const alpha = 0.22 + ((Math.sin(p.phase) + 1) / 2) * 0.52;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = this.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Burn / Light dissolution burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const bp = this.burstParticles[i];
      bp.x += bp.vx;
      bp.y += bp.vy;
      bp.vy -= 0.025;
      bp.life -= bp.decay;
      if (bp.life <= 0) {
        this.burstParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, bp.life);
      ctx.fillStyle = bp.color;
      ctx.shadowBlur = 14;
      ctx.shadowColor = bp.color;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.r * bp.life + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(() => this._loop());
  }
}
