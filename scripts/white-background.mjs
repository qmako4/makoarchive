/**
 * Turns a warehouse photo shot on a green cloth into a product shot on white.
 *
 * How it works:
 *  0. A small shape model outlines the product (see "the shape model" below). It is optional:
 *     without it the colour steps still run on their own.
 *  1. Each pixel gets a "how green is it" score from its hue, not its brightness, so a white
 *     shoe that picks up a little green light from the cloth stays part of the product, while
 *     dark green shadows on the cloth still count as background.
 *  2. Specks are dropped, and the measuring tape is found by its shape (a long, thin, straight
 *     strip) and removed, even where it touches the product.
 *  3. Only real objects are kept (no table edges or leftover tape); holes inside the product are
 *     filled unless they show green cloth (between two shoes, inside a logo or lace loop), which
 *     turns white.
 *  4. The outline is smoothed and pulled in a pixel before it is feathered, so there are no
 *     jagged steps and no green halo, and any green tint the cloth left on the product is taken out.
 *
 * It returns { ok, gallery, reason }. gallery is false when the photo is a close-up whose
 * product runs off the edge of the frame (it would look chopped off on white), or when not
 * enough of the product could be separated. Those photos are still kept as QC photos.
 *
 * It works well when the product is not green itself. Always look at the result.
 */
import sharp from 'sharp';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 1200;

// ---------- the shape model ----------
// A small open model (IS-Net, Apache-2.0, the one rembg uses) that outlines the main object in a
// photo. It is what tells a black shoe's green reflections from the cloth, and a contact shadow
// from the sole. Its runtime lives in scripts/ml (installed on first use, so the site build stays
// light) and the model file (~180 MB, downloaded once) in ~/.cache/makoarchive.
const ML_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ml');
const MODEL_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx';
const MODEL_FILE = path.join(os.homedir(), '.cache', 'makoarchive', 'isnet-general-use.onnx');
let modelPromise;

async function loadModel() {
  try {
    if (!existsSync(path.join(ML_DIR, 'node_modules', 'onnxruntime-node'))) {
      console.log('  setting up the cutout model (first run only)...');
      execSync('npm install --no-audit --no-fund --silent', { cwd: ML_DIR, stdio: 'inherit' });
    }
    if (!existsSync(MODEL_FILE)) {
      console.log('  downloading the cutout model, about 180 MB (first run only)...');
      mkdirSync(path.dirname(MODEL_FILE), { recursive: true });
      const res = await fetch(MODEL_URL);
      if (!res.ok) throw new Error(`model download failed: ${res.status}`);
      const { writeFile } = await import('node:fs/promises');
      await writeFile(`${MODEL_FILE}.part`, Buffer.from(await res.arrayBuffer()));
      renameSync(`${MODEL_FILE}.part`, MODEL_FILE);
    }
    const ort = createRequire(path.join(ML_DIR, 'package.json'))('onnxruntime-node');
    const session = await ort.InferenceSession.create(MODEL_FILE);
    return { ort, session };
  } catch (err) {
    console.warn(`  ! cutout model unavailable (${err.message}); using colour only, so check dark products closely`);
    return null;
  }
}

/** The model's object mask for the photo, 0..1 per pixel at w x h, or null without the model. */
async function objectMask(input, w, h) {
  if (process.env.MAKO_NO_MODEL) return null;
  modelPromise ??= loadModel();
  const model = await modelPromise;
  if (!model) return null;
  const S = 1024;
  const { data } = await sharp(input).rotate().resize(S, S, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let max = 1;
  for (const v of data) if (v > max) max = v;
  const t = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) t[c * S * S + i] = data[i * 3 + c] / max - 0.5;
  const { session, ort } = model;
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, S, S]) });
  const o = out[session.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const m8 = Buffer.alloc(S * S);
  for (let i = 0; i < S * S; i++) m8[i] = Math.round(((o[i] - lo) / (hi - lo || 1)) * 255);
  const resized = await sharp(m8, { raw: { width: S, height: S, channels: 1 } }).resize(w, h, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
  const m = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = resized[i] / 255;
  return m;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Square erosion/dilation of radius r on a 0/1 mask, using an integral image (fast for any r). */
function morph(src, w, h, r, erode) {
  const W = w + 1;
  const sum = new Int32Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      const s = sum[(y1 + 1) * W + x1 + 1] - sum[y0 * W + x1 + 1] - sum[(y1 + 1) * W + x0] + sum[y0 * W + x0];
      // Outside the frame counts as background for erosion.
      const full = (2 * r + 1) * (2 * r + 1);
      out[y * w + x] = erode ? (s === full ? 1 : 0) : s > 0 ? 1 : 0;
    }
  }
  return out;
}

/** Connected components (4-neighbour). Calls visit(members, stats) for each one. */
function components(mask, w, h, visit) {
  const n = w * h;
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0, minX = w, maxX = 0, minY = h, maxY = 0, border = 0;
    const members = [];
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const p = stack[--top];
      members.push(p);
      const x = p % w, y = (p / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border++;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
      if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
      if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
    }
    visit(members, { minX, maxX, minY, maxY, border, area: members.length });
  }
}

/** For each pixel of a mask, the length of the horizontal and vertical run of mask pixels it sits in. */
function runs(mask, w, h) {
  const hRun = new Int32Array(w * h), vRun = new Int32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; ) {
      if (!mask[y * w + x]) { x++; continue; }
      let e = x;
      while (e < w && mask[y * w + e]) e++;
      for (let k = x; k < e; k++) hRun[y * w + k] = e - x;
      x = e;
    }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; ) {
      if (!mask[y * w + x]) { y++; continue; }
      let e = y;
      while (e < h && mask[e * w + x]) e++;
      for (let k = y; k < e; k++) vRun[k * w + x] = e - y;
      y = e;
    }
  return { hRun, vRun };
}

export async function whiteBackground(input, output) {
  const { data, info } = await sharp(input)
    .rotate()
    .resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  const minSide = Math.min(w, h);

  // 1. Green score from hue: 0 = product, 1 = cloth.
  //    Hue alone is unreliable in dark pixels: a black shoe picks up green reflections from the
  //    cloth. So a pixel also needs a real green lead, and to be not much darker than this
  //    photo's cloth (measured first, since lighting varies a lot between sellers).
  const gs = [];
  for (let i = 0; i < n; i += 7) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    if ((g - Math.max(r, b)) / (g + 8) > 0.25) gs.push(g);
  }
  gs.sort((a, b) => a - b);
  const clothG = gs.length > 50 ? gs[gs.length >> 1] : 120;
  const green = new Float32Array(n);
  const hueGreen = new Float32Array(n);
  let fg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const gx = g - Math.max(r, b);
    const ratio = gx / (g + 8);
    const hue = clamp01((ratio - 0.09) / 0.12) * clamp01((gx - 6) / 14);
    green[i] = hue * clamp01((g - 0.3 * clothG) / (0.25 * clothG));
    // Dark with a green lead (a shadow on the cloth, or a reflection): only the model may keep it.
    hueGreen[i] = gx > 4 && g < 0.6 * clothG ? Math.max(hue, 0.6) : hue;
  }
  // With the model: a pixel is product if it is plainly not green (that keeps extras the model
  // skips, like a dust bag or loose pieces), or if the model outlines it and it is not bright cloth
  // (that keeps dark parts with green reflections, and drops shadows next to the product).
  // Without it: colour alone.
  const obj = await objectMask(input, w, h);
  for (let i = 0; i < n; i++)
    fg[i] = obj ? (hueGreen[i] < 0.5 || (obj[i] >= 0.5 && green[i] < 0.8) ? 1 : 0) : green[i] < 0.5 ? 1 : 0;

  // 2a. Drop specks and the tape's tick marks.
  fg = morph(morph(fg, w, h, 2, true), w, h, 2, false);

  // 2b. Measuring tape: long straight strips that are thin across.
  let { hRun, vRun } = runs(fg, w, h);
  const tape = new Uint8Array(n);
  const longRun = 0.3 * minSide, thin = 0.035 * minSide;
  const gap = Math.round(thin);
  for (let i = 0; i < n; i++) {
    if (!fg[i]) continue;
    const x = i % w, y = (i / w) | 0;
    // Tape has background on both sides of it; the straight edge of a shoe or box does not.
    const bgUpDown = (y < gap || !fg[i - gap * w]) && (y >= h - gap || !fg[i + gap * w]);
    const bgLeftRight = (x < gap || !fg[i - gap]) && (x >= w - gap || !fg[i + gap]);
    if ((vRun[i] > longRun && hRun[i] < thin && bgLeftRight) || (hRun[i] > longRun && vRun[i] < thin && bgUpDown)) tape[i] = 1;
  }
  // Grow the tape a little so its edges go too, then cut it out.
  const tapeWide = morph(tape, w, h, 3, false);
  let tapePixels = 0;
  for (let i = 0; i < n; i++) if (tapeWide[i] && fg[i]) { fg[i] = 0; tapePixels++; }
  if (tapePixels) {
    fg = morph(morph(fg, w, h, 2, true), w, h, 2, false);
    ({ hRun, vRun } = runs(fg, w, h));
  }
  const nearTape = tapePixels ? morph(tapeWide, w, h, 6, false) : null;

  // 3a. Keep real objects: not tiny, not a thin sliver along the frame edge.
  const keep = new Uint8Array(n);
  let biggest = 0;
  const comps = [];
  components(fg, w, h, (members, s) => {
    comps.push({ members, s });
    if (s.area > biggest) biggest = s.area;
  });
  for (const { members, s } of comps) {
    const bw = s.maxX - s.minX + 1, bh = s.maxY - s.minY + 1;
    const solid = s.area / (bw * bh);
    const bigEnough = s.area > 0.003 * n && s.area > 0.03 * biggest;
    const sliver = Math.min(bw, bh) < 0.04 * minSide;
    // Leftover tape (e.g. a short L in a corner): nearly all of it is long and thin in one direction.
    let straight = 0;
    for (const p of members) {
      const a = hRun[p], b = vRun[p];
      if (Math.min(a, b) < 0.03 * minSide && Math.max(a, b) > 5 * Math.min(a, b)) straight++;
    }
    let byTape = 0;
    if (nearTape) for (const p of members) byTape += nearTape[p];
    // A small piece left right where the tape was cut out (its corner, say) is tape too.
    const tapeLike = straight > 0.7 * s.area || (byTape > 0.2 * s.area && s.area < 0.05 * biggest);
    // Something at the edge of the frame that isn't the product (table, wall, cloth fold).
    const edgeJunk = s.border > 0.02 * (w + h) && s.area < 0.25 * biggest;
    if (bigEnough && !sliver && !tapeLike && !edgeJunk && solid > 0.15) for (const p of members) keep[p] = 1;
  }

  // 3b. Fill small holes; leave big green gaps as background.
  const bg = new Uint8Array(n);
  for (let i = 0; i < n; i++) bg[i] = keep[i] ? 0 : 1;
  components(bg, w, h, (members, s) => {
    if (s.border) return;
    let g = 0;
    for (const p of members) g += green[p];
    const meanGreen = g / s.area;
    if (meanGreen < 0.35) for (const p of members) keep[p] = 1;
  });

  // 4a. Smooth edge: round off the JPEG jaggies in the outline, pull it in by a pixel so no cloth
  //     is left along it, then feather it.
  const blurred = await sharp(Buffer.from(keep.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } })
    .blur(2)
    .extractChannel(0)
    .raw()
    .toBuffer();
  let smooth = new Uint8Array(n);
  for (let i = 0; i < n; i++) smooth[i] = blurred[i] >= 128 ? 1 : 0;
  smooth = morph(smooth, w, h, 1, true);
  const inner = morph(smooth, w, h, 2, true);
  let minX = w, maxX = -1, minY = h, maxY = -1, area = 0;
  let edgeTouch = 0;
  for (let i = 0; i < n; i++) {
    if (!smooth[i]) continue;
    area++;
    const x = i % w, y = (i / w) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (x <= 1 || y <= 1 || x >= w - 2 || y >= h - 2) edgeTouch++;
  }
  if (maxX < 0 || area < 0.01 * n) return { ok: false, gallery: false, reason: 'no product found' };
  const softAlpha = await sharp(Buffer.from(smooth.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } })
    .blur(0.9)
    .extractChannel(0)
    .raw()
    .toBuffer();

  // 4b. Take the cloth's green tint out of the product (fully at the edge, gently inside).
  const rgba = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    let r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const m = Math.max(r, b);
    if (g > m) {
      const atEdge = !inner[i];
      const tint = g - m < 40; // a cast, not a real green colour
      if (atEdge || tint) g = m + (g - m) * (atEdge ? 0 : 0.25);
    }
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = softAlpha[i];
  }

  // Gallery check: a product that runs off the frame looks chopped off on white.
  const perimeter = 2 * (w + h);
  const runsOff = edgeTouch > 0.06 * perimeter;
  const gallery = !runsOff;
  const reason = runsOff ? 'product runs off the edge of the photo' : '';

  // 5. Centre on a white square with some breathing room.
  const side = Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * 1.18);
  const cut = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .png()
    .toBuffer();
  const canvas = await sharp({ create: { width: side, height: side, channels: 3, background: '#ffffff' } })
    .composite([{ input: cut, left: Math.round((side - (maxX - minX + 1)) / 2), top: Math.round((side - (maxY - minY + 1)) / 2) }])
    .png()
    .toBuffer();
  await sharp(canvas).resize(1000, 1000).jpeg({ quality: 85 }).toFile(output);
  return { ok: true, gallery, reason };
}
