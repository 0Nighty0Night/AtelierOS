const tau = Math.PI * 2;
const unit = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - unit(v)) ** 3;
// Stable particles across frames and both directions.
const seed = (n: number) => {
  const v = Math.sin(n * 127.1 + 37) * 43758.5453;
  return v - Math.floor(v);
};

export function playScene(
  canvas: HTMLCanvasElement,
  closing: boolean,
  duration: number
) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return () => {};
  const c = ctx;
  const root = document.documentElement;
  const style = root.dataset.style;
  const light = root.dataset.mode === 'light';
  const tokens = getComputedStyle(root);
  const color = (key: string) => tokens.getPropertyValue('--c-' + key).trim();
  const primary = color('primary'),
    accent = color('accent'),
    ink = color('ink'),
    base = color('canvas');
  let w = 0,
    h = 0,
    s = 0;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    s = Math.min(w, h);
    const ratio = Math.min(
      devicePixelRatio || 1,
      1.75,
      Math.sqrt(1500000 / Math.max(1, w * h))
    );
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    c.setTransform(ratio, 0, 0, ratio, (w * ratio) / 2, (h * ratio) / 2);
  }
  function glow(
    x: number,
    y: number,
    r: number,
    tint: string,
    opacity: number,
    scale = 1
  ) {
    c.save();
    c.translate(x, y);
    c.scale(1, scale);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, tint);
    g.addColorStop(1, 'transparent');
    c.globalAlpha = opacity;
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    tint: string,
    alpha: number,
    width = 1
  ) {
    c.strokeStyle = tint;
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function atelier(t: number) {
    const reveal = ease(t * 1.65),
      r = s * (0.38 + 0.09 * t);
    glow(0, 0, r * 1.8, primary, 0.34 * reveal);
    c.save();
    c.rotate(t * 0.42);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.strokeStyle = i % 2 ? accent : ink;
      c.globalAlpha = i === 1 ? 0.7 : 0.24;
      c.lineWidth = i === 1 ? 1.5 : 0.75;
      const angle = i * 1.8;
      c.arc(
        0,
        0,
        r * (0.83 + i * 0.053),
        angle,
        angle + tau * ease(t * 1.7 - i * 0.08)
      );
      c.stroke();
    }
    for (let i = 0; i < 144 * reveal; i++) {
      const a = (tau * i) / 144;
      const d = i % 12 === 0 ? 0.077 : i % 3 === 0 ? 0.036 : 0.015;
      line(
        r * Math.cos(a),
        r * Math.sin(a),
        r * (1 + d) * Math.cos(a),
        r * (1 + d) * Math.sin(a),
        ink,
        i % 12 === 0 ? 0.74 : 0.33
      );
    }
    c.restore();
    // Curved luminous filaments spiral out from the nib.
    for (let j = 0; j < 3; j++) {
      const a = 7 * reveal + t * 1.1 + (j * tau) / 3;
      let x = 0,
        y = 0;
      for (let i = 0; i <= 58; i++) {
        const u = i / 58,
          angle = a - (1 - u) * 2.65;
        const d = r * (0.45 + 0.53 * reveal) * (0.35 + u * 0.65);
        const X = d * Math.cos(angle),
          Y = d * Math.sin(angle);
        if (i)
          line(
            x,
            y,
            X,
            Y,
            j === 1 ? primary : accent,
            u * u * 0.9,
            1 + u * 1.6
          );
        x = X;
        y = Y;
      }
      glow(x, y, s * 0.11, accent, 0.65);
      glow(x, y, s * 0.055, ink, 0.96, 0.08);
    }
    for (let i = 0; i < 115; i++) {
      const a = seed(i) * tau + t * (0.4 + seed(i + 40));
      const d = (0.25 + seed(i + 8) ** 2 * 1.25) * s * (0.22 + reveal);
      const x = d * Math.cos(a),
        y = d * Math.sin(a),
        size = seed(i + 6) * 2 + 0.4;
      c.globalAlpha = 0.3 + 0.6 * seed(i + 3);
      c.fillStyle = i % 3 ? accent : ink;
      c.fillRect(x, y, size, size);
      if (i % 11 === 0) line(x, y - size * 3, x, y + size * 3, ink, 0.6);
    }
    glow(0, 0, r * 0.91, base, 0.98);
    glow(
      0,
      0,
      w * 0.51,
      accent,
      0.64 * Math.sin(Math.PI * unit(t * 1.8)),
      0.025
    );
  }
  function cyber(t: number) {
    const travel = 1 - (1 - t) ** 2,
      a = s * 0.35;
    glow(0, 0, s * 0.85, primary, 0.32);
    for (let i = 0; i < 32; i++) {
      const angle = (i * tau) / 32;
      line(
        a * Math.cos(angle),
        a * 0.68 * Math.sin(angle),
        w * Math.cos(angle) * 2,
        h * Math.sin(angle) * 2,
        primary,
        0.18
      );
    }
    for (let i = 0; i < 13; i++) {
      const z = (i / 13 + travel * 0.61) % 1;
      const x = a / (1 - z),
        y = x * 0.68,
        cut = x * 0.19;
      c.beginPath();
      c.moveTo(-x + cut, -y);
      c.lineTo(x - cut, -y);
      c.lineTo(x, -y + cut);
      c.lineTo(x, y - cut);
      c.lineTo(x - cut, y);
      c.lineTo(-x + cut, y);
      c.lineTo(-x, y - cut);
      c.lineTo(-x, -y + cut);
      c.closePath();
      c.globalAlpha = 0.15 + 0.62 * z;
      c.lineWidth = 1 + z * 2;
      c.strokeStyle = i % 4 ? primary : accent;
      c.stroke();
    }
    for (let i = 0; i < 94; i++) {
      const angle = seed(i) * tau,
        z = (seed(i + 130) + travel * (0.65 + seed(i + 42))) % 1;
      const x = (a * Math.cos(angle)) / (1 - z),
        y = (a * 0.68 * Math.sin(angle)) / (1 - z);
      const k = 1 + 0.64 * z * (1 - t) + 0.05;
      line(x, y, x * k, y * k, i % 5 ? primary : accent, z * 0.94, 1 + z * 2);
    }
    const pos = (ease(t * 1.6) - 0.5) * w * 1.3;
    glow(pos, 0, s * 0.22, primary, 0.68, 5);
    line(pos, -h / 2, pos, h / 2, ink, 0.73, 1.5);
    for (const sign of [-1, 1]) {
      glow(0, sign * a * 0.65, a, primary, 0.85, 0.047);
      for (let i = -6; i <= 6; i++) {
        const x = i * s * 0.022,
          y = sign * a * 0.53;
        line(
          x,
          y,
          x + 3,
          y - 6,
          Math.abs(i) <= 6 * travel ? accent : primary,
          0.86,
          3
        );
      }
    }
  }
  function japan(t: number) {
    const rise = ease(t * 1.35),
      sunY = h * (0.12 - 0.33 * rise),
      r = s * (0.112 + 0.032 * t);
    const water = 0.22 * h;
    glow(0, sunY, s * 0.86, accent, 0.54);
    c.fillStyle = light ? '#bb3b33' : '#f27757';
    c.globalAlpha = 0.96;
    c.beginPath();
    c.arc(0, sunY, r, 0, tau);
    c.fill();
    for (let layer = 0; layer < 4; layer++) {
      c.beginPath();
      c.moveTo(-w / 2, water);
      for (let x = -w / 2; x <= w / 2 + 4; x += 4) {
        const u = x / s,
          v = u + (layer % 2 ? 1 : -1) * t * 0.045 * (layer + 1) + layer * 13;
        const y =
          h * (0.065 + 0.055 * layer) -
          Math.min(1, Math.abs(u) * 1.95) * h * 0.31 +
          s *
            (0.05 * Math.sin(7 * v) +
              0.023 * Math.cos(21 * v) +
              0.008 * Math.sin(83 * v) +
              0.004 * Math.cos(240 * v));
        c.lineTo(x, Math.min(water, y));
      }
      c.lineTo(w / 2 + 4, water);
      c.closePath();
      c.fillStyle = light ? '#27384a' : '#090e1b';
      c.globalAlpha = 0.19 + 0.18 * layer;
      c.fill();
      glow(
        (layer % 2 ? 1 : -1) * w * (0.44 - 0.23 * t),
        h * (0.04 + layer * 0.05),
        w * 0.61,
        light ? base : '#b68583',
        light ? 0.61 : 0.24,
        (0.08 * h) / w
      );
    }
    c.globalAlpha = 1;
    c.fillStyle = light ? '#cbc2b6' : '#111728';
    c.fillRect(-w / 2, water, w, h * 0.3);
    glow(0, water, s * 0.32, accent, 0.47, 1.6);
    for (let i = 0; i < 115; i++) {
      const u = seed(i),
        y = water + h * 0.28 * u * u,
        x =
          (seed(i + 17) - 0.5) * s * (0.16 + 0.42 * u) +
          s * 0.018 * Math.sin(i + 9 * t);
      line(
        x,
        y,
        x + s * seed(i + 1) * 0.067,
        y,
        light ? base : '#ffd2a2',
        0.25 + 0.46 * seed(i + 12),
        1 + u
      );
    }
    // Gate and broken reflection, anchored to the waterline.
    c.save();
    c.translate(0, water);
    c.scale(s * 0.001, s * 0.001);
    for (const sign of [1, -1]) {
      c.save();
      c.scale(1, sign);
      c.globalAlpha = sign === 1 ? 1 : 0.21;
      c.fillStyle = '#241c26';
      for (const x of [-43, 33]) c.fillRect(x, -94, 10, 95);
      c.fillRect(-64, -72, 128, 6);
      c.fillRect(-4, -94, 8, 24);
      c.beginPath();
      c.moveTo(-79, -105);
      c.quadraticCurveTo(0, -91, 79, -105);
      c.lineTo(70, -92);
      c.quadraticCurveTo(0, -82, -70, -92);
      c.fill();
      c.restore();
    }
    c.restore();
    for (let i = 0; i < 32; i++) {
      const z = seed(i + 51),
        size = 1.5 + z ** 4 * s * 0.024;
      c.save();
      c.translate(
        (((seed(i) + t * 0.42 * z) % 1) - 0.5) * w,
        (((seed(i + 6) + t * 0.55 * z) % 1) - 0.5) * h
      );
      c.rotate(i + t * 6);
      c.fillStyle = i % 3 ? '#eda29b' : '#ffd9cf';
      c.globalAlpha = 0.43 + 0.53 * z;
      c.beginPath();
      c.ellipse(
        0,
        0,
        size,
        size * (0.18 + 0.34 * Math.abs(Math.sin(i + t * 5))),
        0,
        0,
        tau
      );
      c.fill();
      c.restore();
    }
  }
  resize();
  window.addEventListener('resize', resize);
  const start = performance.now();
  let id = 0;
  function frame(now: number) {
    const p = unit((now - start) / duration);
    if (w && h) {
      c.globalAlpha = 1;
      c.fillStyle = base;
      c.fillRect(-w / 2, -h / 2, w, h);
      const t = closing ? 1 - p : p;
      if (style === 'japan') japan(t);
      else if (style === 'cyber') cyber(t);
      else atelier(t);
    }
    if (p < 1) id = requestAnimationFrame(frame);
  }
  frame(start);
  return () => {
    window.removeEventListener('resize', resize);
    cancelAnimationFrame(id);
  };
}
