/**
 * Server-side helpers for the admin Pages Functions (functions/api/admin/*).
 * Only standard Web APIs (fetch, crypto.subtle), so this runs on Cloudflare.
 *
 * Secrets (set in Cloudflare Pages → Settings → Variables and Secrets, never in the repo):
 *   ADMIN_PASSWORD  the password for /admin
 *   GITHUB_TOKEN    a fine-grained token with "Contents: read and write" on the repo
 * Optional plain variables:
 *   GITHUB_REPO     default qmako4/makoarchive
 *   GITHUB_BRANCH   default main (the branch Cloudflare publishes from)
 *   YUPOO_STORES    seller Yupoo stores to search for a pasted listing's real photos (default woodtableguy888)
 */
import { applyCategoryChanges, buildEntry, existingSlugs, insertEntry, removeEntry, listProducts, nextId, type CategoryChange, type PublishItem } from './yupoo';

export interface AdminEnv {
  ADMIN_PASSWORD?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  /** Seller Yupoo stores searched for a pasted Taobao / Weidian / 1688 link, comma separated (default woodtableguy888). */
  YUPOO_STORES?: string;
}

export const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export const fail = (message: string, status = 400) => json({ error: message }, status);

// ---------- session cookie ----------
export const COOKIE = 'ma_admin';
const SESSION_DAYS = 30;
const enc = new TextEncoder();

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function sign(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`makoarchive-admin:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}

/** Constant-time string compare (via HMAC so lengths don't leak either). */
export async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([sign('cmp', a), sign('cmp', b)]);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export async function makeSessionCookie(env: AdminEnv) {
  const exp = String(Date.now() + SESSION_DAYS * 864e5);
  const token = `${exp}.${await sign(env.ADMIN_PASSWORD!, exp)}`;
  return `${COOKIE}=${token}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}

export const clearCookie = `${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function isSignedIn(request: Request, env: AdminEnv) {
  if (!env.ADMIN_PASSWORD) return false;
  const raw = request.headers.get('cookie') ?? '';
  const token = raw.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await sign(env.ADMIN_PASSWORD, exp));
}

// ---------- GitHub ----------
export const repoOf = (env: AdminEnv) => env.GITHUB_REPO || 'qmako4/makoarchive';
export const branchOf = (env: AdminEnv) => env.GITHUB_BRANCH || 'main';
const ITEMS_PATH = 'src/data/items.ts';

export class GitHubError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function gh<T = any>(env: AdminEnv, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!env.GITHUB_TOKEN) throw new GitHubError('GITHUB_TOKEN is not set in Cloudflare', 500);
  const res = await fetch(`https://api.github.com/repos/${repoOf(env)}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'makoarchive-admin',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let msg = text.slice(0, 300);
    try {
      msg = JSON.parse(text).message ?? msg;
    } catch {
      /* not JSON */
    }
    if (res.status === 401) msg = 'GitHub rejected the token (expired or wrong). Make a new one and update GITHUB_TOKEN.';
    if (res.status === 403 || res.status === 404)
      msg = `GitHub said ${res.status}: the token can't reach ${repoOf(env)}. Check it has "Contents: Read and write" on that repo. (${msg})`;
    throw new GitHubError(msg, res.status);
  }
  return res.json() as Promise<T>;
}

const fromB64Utf8 = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function readItems(env: AdminEnv, ref: string) {
  const file = await gh<{ content: string }>(env, `/contents/${ITEMS_PATH}?ref=${encodeURIComponent(ref)}`);
  return fromB64Utf8(file.content);
}

export async function listSlugs(env: AdminEnv) {
  return existingSlugs(await readItems(env, branchOf(env)));
}

export async function listCatalogue(env: AdminEnv) {
  return listProducts(await readItems(env, branchOf(env)));
}

/** One commit that changes only src/data/items.ts. Retries once if the branch moved meanwhile. */
async function commitItems(env: AdminEnv, message: string, edit: (src: string) => string) {
  const branch = branchOf(env);
  for (let attempt = 0; attempt < 2; attempt++) {
    const ref = await gh<{ object: { sha: string } }>(env, `/git/ref/heads/${branch}`);
    const head = ref.object.sha;
    const commit = await gh<{ tree: { sha: string } }>(env, `/git/commits/${head}`);
    const updated = edit(await readItems(env, head));
    const tree = await gh<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: { base_tree: commit.tree.sha, tree: [{ path: ITEMS_PATH, mode: '100644', type: 'blob', content: updated }] },
    });
    const made = await gh<{ sha: string; html_url: string }>(env, '/git/commits', {
      method: 'POST',
      body: { message, tree: tree.sha, parents: [head] },
    });
    try {
      await gh(env, `/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: made.sha, force: false } });
      return { commitUrl: made.html_url, branch };
    } catch (e) {
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
  throw new GitHubError('The branch kept changing. Try again.', 409);
}

/** Moves products to other categories in one commit. */
export async function saveCategories(env: AdminEnv, changes: CategoryChange[]) {
  const what = changes.length === 1 ? changes[0].slug : `${changes.length} products`;
  return commitItems(env, `Move ${what} to another category from the admin page`, (src) => applyCategoryChanges(src, changes));
}

/** Every file under a folder of the repo at a commit (two levels deep is enough for public/products/<slug>/white/). */
async function filesUnder(env: AdminEnv, dir: string, ref: string, depth = 2): Promise<string[]> {
  let list: { path: string; type: string }[];
  try {
    list = await gh(env, `/contents/${dir}?ref=${encodeURIComponent(ref)}`);
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return [];
    throw e;
  }
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const f of list) {
    if (f.type === 'file') out.push(f.path);
    else if (f.type === 'dir' && depth > 1) out.push(...(await filesUnder(env, f.path, ref, depth - 1)));
  }
  return out;
}

/** Takes a product off the site in one commit: its entry in src/data/items.ts and its photo folder. */
export async function removeProduct(env: AdminEnv, slug: string) {
  const branch = branchOf(env);
  for (let attempt = 0; attempt < 2; attempt++) {
    const ref = await gh<{ object: { sha: string } }>(env, `/git/ref/heads/${branch}`);
    const head = ref.object.sha;
    const commit = await gh<{ tree: { sha: string } }>(env, `/git/commits/${head}`);
    const src = await readItems(env, head);
    const title = listProducts(src).find((p) => p.slug === slug)?.title ?? slug;
    const updated = removeEntry(src, slug);
    // Leave the photos alone if another product still points at them.
    const folder = `public/products/${slug}`;
    const photos = updated.includes(`/products/${slug}/`) ? [] : await filesUnder(env, folder, head);
    const tree = await gh<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: {
        base_tree: commit.tree.sha,
        tree: [
          { path: ITEMS_PATH, mode: '100644', type: 'blob', content: updated },
          ...photos.map((path) => ({ path, mode: '100644', type: 'blob', sha: null })),
        ],
      },
    });
    const made = await gh<{ sha: string; html_url: string }>(env, '/git/commits', {
      method: 'POST',
      body: { message: `Remove ${title} from the admin page`, tree: tree.sha, parents: [head] },
    });
    try {
      await gh(env, `/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: made.sha, force: false } });
      return { commitUrl: made.html_url, branch, photosRemoved: photos.length };
    } catch (e) {
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
  throw new GitHubError('The branch kept changing. Try again.', 409);
}

/** Uploads one file's bytes as a git blob and returns its sha. */
export async function createBlob(env: AdminEnv, bytes: ArrayBuffer) {
  const u8 = new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  const out = await gh<{ sha: string }>(env, '/git/blobs', { method: 'POST', body: { content: btoa(bin), encoding: 'base64' } });
  return out.sha;
}

export interface PublishPhoto {
  name: string; // 01.jpg
  qcSha: string;
  whiteSha?: string;
  /** Only used as a variant's swatch picture, not in the gallery or the QC photos. */
  variantOnly?: boolean;
}

/**
 * One commit: the photos + the new entry in src/data/items.ts. Retries once if main moved meanwhile.
 * keepQc false leaves the QC list empty (no QC section on the product page); originals are then only
 * saved where the gallery needs them (no white copy).
 */
export async function publishItem(env: AdminEnv, item: PublishItem, photos: PublishPhoto[], useWhite: boolean, keepQc = true) {
  const branch = branchOf(env);
  const base = `public/products/${item.slug}`;
  const url = (p: string) => `/products/${item.slug}/${p}`;
  const galleryPhotos = photos.filter((p) => !p.variantOnly);
  const originals = galleryPhotos.map((p) => url(p.name));
  // Each photo shows white when a white copy was sent (all photos, or only the cover), else the original.
  const images = galleryPhotos.map((p) => (useWhite && p.whiteSha ? url(`white/${p.name}`) : url(p.name)));
  const qcImages = keepQc ? originals : [];
  // Each variant's picture: the gallery version of its photo (white when there is one).
  const byName = new Map(photos.map((p) => [p.name, p]));
  const variantImages = (item.variants ?? []).map((v) => {
    const p = v.photo ? byName.get(v.photo) : undefined;
    if (!p) return '';
    return useWhite && p.whiteSha ? url(`white/${p.name}`) : url(p.name);
  });
  const used = new Set([...images, ...qcImages, ...variantImages.filter(Boolean)]);
  const savedOriginals = photos.filter((p) => used.has(url(p.name)));

  for (let attempt = 0; attempt < 2; attempt++) {
    const ref = await gh<{ object: { sha: string } }>(env, `/git/ref/heads/${branch}`);
    const head = ref.object.sha;
    const commit = await gh<{ tree: { sha: string } }>(env, `/git/commits/${head}`);
    const src = await readItems(env, head);
    if (existingSlugs(src).includes(item.slug))
      throw new GitHubError(`A product called "${item.slug}" already exists. Change the link name and try again.`, 409);
    const id = nextId(src);
    const updated = insertEntry(src, buildEntry(item, id, images, qcImages, variantImages));

    const tree = await gh<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: {
        base_tree: commit.tree.sha,
        tree: [
          { path: ITEMS_PATH, mode: '100644', type: 'blob', content: updated },
          ...savedOriginals.map((p) => ({ path: `${base}/${p.name}`, mode: '100644', type: 'blob', sha: p.qcSha })),
          ...(useWhite
            ? photos.filter((p) => p.whiteSha).map((p) => ({ path: `${base}/white/${p.name}`, mode: '100644', type: 'blob', sha: p.whiteSha }))
            : []),
        ],
      },
    });
    const made = await gh<{ sha: string; html_url: string }>(env, '/git/commits', {
      method: 'POST',
      body: { message: `Add ${item.title} (${id}) from the admin page`, tree: tree.sha, parents: [head] },
    });
    try {
      await gh(env, `/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: made.sha, force: false } });
      return { id, commitUrl: made.html_url, branch };
    } catch (e) {
      // 422 = the branch moved since we read it (another publish). Try once more on top of it.
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
  throw new GitHubError('The branch kept changing. Try again.', 409);
}
