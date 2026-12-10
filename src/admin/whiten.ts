/**
 * Browser version of scripts/white-background.mjs (Cloudflare can't run sharp, so the
 * admin page does the photo work on the phone/computer with a <canvas>).
 *
 * qcJpeg:    the photo as-is, at most 1400px, JPEG 82%.
 * whiteJpeg: green cloth turned white, product centred on a 1000×1000 square, JPEG 85%.
 *            Resolves to null when no product could be found (e.g. a size chart).
 */

const toBlob = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode JPEG'))), 'image/jpeg', q));

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function fit(img: ImageBitmap, max: number) {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  return { w: Math.max(1, Math.round(img.width * s)), h: Math.max(1, Math.round(img.height * s)) };
}

export async function qcJpeg(img: ImageBitmap) {
  const { w, h } = fit(img, 1400);
  const c = canvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return toBlob(c, 0.82);
}

/** Square min/max filter of radius r (out-of-image counts as 0), done as two 1-D passes. */
function morph(src: Uint8Array, w: number, h: number, r: number, erode: boolean) {
  const tmp = new Uint8Array(src.length);
  const out = new Uint8Array(src.length);
  const win = 2 * r + 1;
  // Horizontal: count foreground pixels in the window.
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let count = 0;
    for (let x = -r; x <= r; x++) if (x >= 0 && x < w) count += src[row + x];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = erode ? (count === win ? 1 : 0) : count > 0 ? 1 : 0;
      const outX = x - r, inX = x + r + 1;
      if (outX >= 0) count -= src[row + outX];
      if (inX < w) count += src[row + inX];
    }
  }
  for (let x = 0; x < w; x++) {
    let count = 0;
    for (let y = -r; y <= r; y++) if (y >= 0 && y < h) count += tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = erode ? (count === win ? 1 : 0) : count > 0 ? 1 : 0;
      const outY = y - r, inY = y + r + 1;
      if (outY >= 0) count -= tmp[outY * w + x];
      if (inY < h) count += tmp[inY * w + x];
    }
  }
  return out;
}

/** Small blur of the 0/1 mask into 0..1 alpha for a soft edge (two 3×3 box passes). */
function soften(mask: Uint8Array, w: number, h: number) {
  let a = Float32Array.from(mask);
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            s += a[yy * w + xx];
            n++;
          }
        }
        b[y * w + x] = s / n;
      }
    a = b;
  }
  return a;
}

export async function whiteJpeg(img: ImageBitmap): Promise<Blob | null> {
  const { w, h } = fit(img, 1200);
  const n = w * h;
  const c = canvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // 1. Foreground = not green.
  let fg: Uint8Array = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    fg[i] = g > r + 12 && g > b + 8 ? 0 : 1;
  }

  // 2. Opening (3× erode then 3× dilate with a 3×3 square == one 7×7 pass each).
  fg = morph(morph(fg, w, h, 3, true), w, h, 3, false);

  // 3. Keep only big, solid blobs.
  const label = new Int32Array(n);
  const keep = new Uint8Array(n);
  const stack = new Int32Array(n);
  const members = new Int32Array(n);
  let next = 0;
  for (let start = 0; start < n; start++) {
    if (!fg[start] || label[start]) continue;
    next++;
    let top = 0, count = 0, minX = w, maxX = 0, minY = h, maxY = 0;
    stack[top++] = start;
    label[start] = next;
    while (top) {
      const p = stack[--top];
      members[count++] = p;
      const x = p % w, y = (p / w) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && fg[p - 1] && !label[p - 1]) { label[p - 1] = next; stack[top++] = p - 1; }
      if (x < w - 1 && fg[p + 1] && !label[p + 1]) { label[p + 1] = next; stack[top++] = p + 1; }
      if (y > 0 && fg[p - w] && !label[p - w]) { label[p - w] = next; stack[top++] = p - w; }
      if (y < h - 1 && fg[p + w] && !label[p + w]) { label[p + w] = next; stack[top++] = p + w; }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (count > 0.02 * n && Math.min(bw, bh) > 0.08 * Math.min(w, h) && count > 0.2 * bw * bh)
      for (let k = 0; k < count; k++) keep[members[k]] = 1;
  }

  // 4. Fill holes: anything not reachable from the border through background is product.
  const outside = new Uint8Array(n);
  let top = 0;
  const seed = (p: number) => {
    if (!keep[p] && !outside[p]) {
      outside[p] = 1;
      stack[top++] = p;
    }
  };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (top) {
    const p = stack[--top];
    const x = p % w, y = (p / w) | 0;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (y > 0) seed(p - w);
    if (y < h - 1) seed(p + w);
  }

  let minX = w, maxX = -1, minY = h, maxY = -1;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    if (!outside[i]) {
      mask[i] = 1;
      const x = i % w, y = (i / w) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  if (maxX < 0) return null;

  // 5. Blend onto white with a soft edge, then crop a padded square around the product.
  const alpha = soften(mask, w, h);
  for (let i = 0; i < n; i++) {
    const a = alpha[i];
    data[i * 4] = data[i * 4] * a + 255 * (1 - a);
    data[i * 4 + 1] = data[i * 4 + 1] * a + 255 * (1 - a);
    data[i * 4 + 2] = data[i * 4 + 2] * a + 255 * (1 - a);
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  const side = Math.round(Math.max(maxX - minX, maxY - minY) * 1.3);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  // Square canvas `side` wide, product centred, white everywhere else.
  const sq = canvas(side, side);
  const sctx = sq.getContext('2d')!;
  sctx.fillStyle = '#fff';
  sctx.fillRect(0, 0, side, side);
  sctx.drawImage(c, Math.round(side / 2 - cx), Math.round(side / 2 - cy));
  const out = canvas(1000, 1000);
  const octx = out.getContext('2d')!;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(sq, 0, 0, 1000, 1000);
  return toBlob(out, 0.85);
}
