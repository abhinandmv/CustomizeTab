// "3D" photos without AI: the sky is everything that spreads from the top edge through similar
// colours; the land is what's left and touches the bottom edge. Land is drawn in front of the clock.
// All functions work on a small copy of the photo (w × h pixels) and are pure, so they're tested.

/** 1 = sky. A pixel joins when its colour is within `tol` (RGB distance) of the sky pixel beside
    it, so smooth sky gradients spread while the sharp change at the horizon stops the fill. */
export function skyMask(rgba, w, h, tol) {
  const n = w * h, sky = new Uint8Array(n), queue = new Int32Array(n), t2 = tol * tol;
  let head = 0, tail = 0;
  for (let x = 0; x < w; x++) { sky[x] = 1; queue[tail++] = x; }
  const visit = (i, j) => {
    if (sky[j]) return;
    const p = i * 4, q = j * 4;
    const dr = rgba[p] - rgba[q], dg = rgba[p + 1] - rgba[q + 1], db = rgba[p + 2] - rgba[q + 2];
    if (dr * dr + dg * dg + db * db <= t2) { sky[j] = 1; queue[tail++] = j; }
  };
  while (head < tail) {
    const i = queue[head++], x = i % w;
    if (i >= w) visit(i, i - w);
    if (i < n - w) visit(i, i + w);
    if (x > 0) visit(i, i - 1);
    if (x < w - 1) visit(i, i + 1);
  }
  return sky;
}

/** 255 = land in front of the clock: not sky AND connected to the bottom edge, so clouds,
    birds or the moon (islands inside the sky) stay behind the clock. */
export function landAlpha(sky, w, h) {
  const n = w * h, a = new Uint8ClampedArray(n), queue = new Int32Array(n);
  let head = 0, tail = 0;
  for (let i = n - w; i < n; i++) if (!sky[i]) { a[i] = 255; queue[tail++] = i; }
  const visit = (j) => { if (!sky[j] && !a[j]) { a[j] = 255; queue[tail++] = j; } };
  while (head < tail) {
    const i = queue[head++], x = i % w;
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
  }
  return a;
}

/** Box blur of radius r (horizontal, then vertical): the "soft edge" slider. */
export function blur(a, w, h, r) {
  if (r < 1) return a;
  const tmp = new Float32Array(w * h), out = new Uint8ClampedArray(w * h), k = 2 * r + 1;
  const cx = (x) => Math.min(w - 1, Math.max(0, x)), cy = (y) => Math.min(h - 1, Math.max(0, y));
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += a[row + cx(x)];
    for (let x = 0; x < w; x++) { tmp[row + x] = sum / k; sum += a[row + cx(x + r + 1)] - a[row + cx(x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[cy(y) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = sum / k; sum += tmp[cy(y + r + 1) * w + x] - tmp[cy(y - r) * w + x]; }
  }
  return out;
}

/** Brush strokes (RGBA, same size): red = bring forward, green = push back. Changes `a` in place. */
export function applyEdits(a, edits) {
  for (let i = 0; i < a.length; i++) {
    a[i] = Math.max(a[i], edits[i * 4]) * (1 - edits[i * 4 + 1] / 255);
  }
  return a;
}

/** The whole recipe: photo pixels + settings + brush → alpha (255 = in front of the clock). */
export const cutout = (rgba, w, h, tol, soft, edits) =>
  applyEdits(blur(landAlpha(skyMask(rgba, w, h, tol), w, h), w, h, soft), edits);
