#!/usr/bin/env node
/**
 * Redo the white-background gallery shots of a product that is already in the catalogue.
 *
 *   npm run rewhite -- <slug>                 e.g. npm run rewhite -- dior-b30-sneaker-white
 *   npm run rewhite -- <slug> --skip 8,12-14  leave photos out of the gallery by number
 *
 * It cuts every QC photo in public/products/<slug>/ out again, writes the results to
 * public/products/<slug>/white/, and sets the product's gallery (`images` and the default
 * variant picture) in src/data/items.ts. Close-ups whose product runs off the edge of the photo
 * stay QC photos only. QC photos are not touched.
 */
import { readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { whiteBackground } from './white-background.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITEMS_FILE = path.join(ROOT, 'src/data/items.ts');

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--skip');
if (!slug) {
  console.error('Usage: npm run rewhite -- <slug> [--skip 8,12-14]');
  process.exit(1);
}
const skip = new Set();
const skipArg = args.includes('--skip') ? args[args.indexOf('--skip') + 1] : '';
for (const part of (skipArg ?? '').split(',').filter(Boolean)) {
  const [a, b] = part.split('-').map(Number);
  for (let k = a; k <= (b || a); k++) skip.add(k);
}

const dir = path.join(ROOT, 'public/products', slug);
const photos = (await readdir(dir)).filter((f) => /^\d+\.jpg$/.test(f)).sort();
if (!photos.length) throw new Error(`No photos in public/products/${slug}/`);

const whiteDir = path.join(dir, 'white');
await rm(whiteDir, { recursive: true, force: true });
await mkdir(whiteDir, { recursive: true });

const gallery = [];
const qcOnly = [];
for (const name of photos) {
  const num = Number(name.slice(0, -4));
  const out = path.join(whiteDir, name);
  process.stdout.write(`  photo ${name}\r`);
  if (skip.has(num)) {
    qcOnly.push(`${num} (skipped)`);
    continue;
  }
  const res = await whiteBackground(path.join(dir, name), out).catch((err) => ({ ok: false, reason: err.message }));
  if (res.ok && res.gallery) gallery.push(`/products/${slug}/white/${name}`);
  else {
    qcOnly.push(`${num} (${res.reason})`);
    if (res.ok) await rm(out, { force: true });
  }
}
console.log('');
if (!gallery.length) throw new Error('No photo made a clean gallery shot, so items.ts was left alone.');

// Update the product's gallery in items.ts.
const items = await readFile(ITEMS_FILE, 'utf8');
const at = items.indexOf(`slug: '${slug}'`);
if (at < 0) throw new Error(`No product with slug "${slug}" in src/data/items.ts`);
const end = items.indexOf('\n  },', at);
let block = items.slice(at, end);
const list = gallery.map((g) => `      '${g}',`).join('\n');
block = block.replace(/images: \[[\s\S]*?\],/, `images: [\n${list}\n    ],`);
block = block.replace(/(variants: \[\{ name: '[^']*', image: )'[^']*'/, `$1'${gallery[0]}'`);
await writeFile(ITEMS_FILE, items.slice(0, at) + block + items.slice(end));

console.log(`${slug}: ${gallery.length} gallery shots`);
if (qcOnly.length) console.log(`  QC only, not in the gallery: photo ${qcOnly.join(', ')}`);
