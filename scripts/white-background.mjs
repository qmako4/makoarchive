/**
 * Turns a warehouse photo shot on a green cloth into a product shot on white.
 *
 * How: every pixel that is clearly green is treated as background. Small specks and thin
 * lines (the measuring tape) are dropped, holes inside the product are filled, and the
 * product is cropped to a centred square on white.
 *
 * It works well when the product is not green itself. Always look at the result:
 * the original photo is kept as a QC photo either way.
 */
import sharp from 'sharp';

const SIZE = 1200;

export async function whiteBackground(input, output) {
  const { data, info } = await sharp(input)
    .rotate()
    .resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;

  // 1. Foreground = not green.
  let fg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    fg[i] = g > r + 12 && g > b + 8 ? 0 : 1;
  }

  // 2. Opening (erode then dilate) to cut thin lines and specks.
  const morph = (src, erode) => {
    const out = new Uint8Array(n);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = erode ? 1 : 0;
        for (let dy = -1; dy <= 1 && v === (erode ? 1 : 0); dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy, xx = x + dx;
            const s = yy < 0 || yy >= h || xx < 0 || xx >= w ? 0 : src[yy * w + xx];
            if (erode && !s) { v = 0; break; }
            if (!erode && s) { v = 1; break; }
          }
        out[y * w + x] = v;
      }
    return out;
  };
  for (let k = 0; k < 3; k++) fg = morph(fg, true);
  for (let k = 0; k < 3; k++) fg = morph(fg, false);

  // 3. Keep only big, solid blobs (drops the L-shaped tape and stray bits).
  const label = new Int32Array(n);
  const keep = new Uint8Array(n);
  const stack = new Int32Array(n);
  let next = 0;
  for (let start = 0; start < n; start++) {
    if (!fg[start] || label[start]) continue;
    next++;
    let top = 0, area = 0, minX = w, maxX = 0, minY = h, maxY = 0;
    stack[top++] = start;
    label[start] = next;
    const members = [];
    while (top) {
      const p = stack[--top];
      members.push(p);
      area++;
      const x = p % w, y = (p / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= n || label[q] || !fg[q]) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === w - 1)) continue;
        label[q] = next;
        stack[top++] = q;
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (area > 0.02 * n && Math.min(bw, bh) > 0.08 * Math.min(w, h) && area > 0.2 * bw * bh)
      for (const p of members) keep[p] = 1;
  }

  // 4. Fill holes: anything not reachable from the border through background is product.
  const outside = new Uint8Array(n);
  let top = 0;
  for (let x = 0; x < w; x++) for (const p of [x, (h - 1) * w + x]) if (!keep[p] && !outside[p]) { outside[p] = 1; stack[top++] = p; }
  for (let y = 0; y < h; y++) for (const p of [y * w, y * w + w - 1]) if (!keep[p] && !outside[p]) { outside[p] = 1; stack[top++] = p; }
  while (top) {
    const p = stack[--top];
    const x = p % w;
    for (const q of [p - 1, p + 1, p - w, p + w]) {
      if (q < 0 || q >= n || outside[q] || keep[q]) continue;
      if ((q === p - 1 && x === 0) || (q === p + 1 && x === w - 1)) continue;
      outside[q] = 1;
      stack[top++] = q;
    }
  }

  let minX = w, maxX = -1, minY = h, maxY = -1;
  const mask = Buffer.alloc(n);
  for (let i = 0; i < n; i++)
    if (!outside[i]) {
      mask[i] = 255;
      const x = i % w, y = (i / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  if (maxX < 0) return false; // nothing found

  // 5. Composite on white with a soft edge, crop to a padded square.
  const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i * 4] = data[i * 3]; rgba[i * 4 + 1] = data[i * 3 + 1]; rgba[i * 4 + 2] = data[i * 3 + 2]; rgba[i * 4 + 3] = soft[i];
  }
  const side = Math.round(Math.max(maxX - minX, maxY - minY) * 1.3);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const cut = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .png()
    .toBuffer();
  const canvas = await sharp({ create: { width: side, height: side, channels: 3, background: '#ffffff' } })
    .composite([{ input: cut, left: Math.max(0, Math.round(side / 2 - (cx - minX))), top: Math.max(0, Math.round(side / 2 - (cy - minY))) }])
    .png()
    .toBuffer();
  // sharp runs resize before composite in one pipeline, so resize in a second step.
  await sharp(canvas)
    .resize(1000, 1000)
    .jpeg({ quality: 85 })
    .toFile(output);
  return true;
}
