import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { categoryLabel } from '../config/categories';
import { CATEGORY_IDS, categoryDefaults, guessCategory, SLUG_RE, TIER_IDS, USD_TO_CNY, slugify, type AlbumDraft, type AlbumPhoto, type ListedProduct, type PublishItem, type YupooMatch } from './yupoo';
import { qcJpeg, whiteJpeg } from './whiten';

type Photo = {
  key: string;
  src?: AlbumPhoto;
  file?: File;
  status: 'waiting' | 'loading' | 'ready' | 'failed';
  qc?: Blob;
  white?: Blob | null;
  qcUrl?: string;
  whiteUrl?: string;
  include: boolean;
  /** 'swatch': a variant's own picture from the listing, kept out of the gallery. */
  role?: 'gallery' | 'swatch';
};

type VariantRow = { id: string; name: string; photoKey?: string };

type Session = { repo: string; branch: string; githubReady: boolean };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Error ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

const input =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] outline-none focus:border-ink dark:border-line-dark dark:bg-studio-dark dark:focus:border-paper';
const label = 'mb-1 block text-[11px] font-semibold uppercase tracking-label text-neutral-500';
const btn = 'rounded-full px-5 py-3 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-40';
const primary = `${btn} bg-ink text-paper dark:bg-paper dark:text-ink`;
const ghost = `${btn} border border-line dark:border-line-dark`;

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | 'checking'>('checking');
  const [setupError, setSetupError] = useState('');
  const [tab, setTab] = useState<'add' | 'categories' | 'products'>('add');

  const check = useCallback(async () => {
    try {
      setSession(await api<Session>('/api/admin/session'));
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 503) setSetupError(err.message);
      else if (err.status !== 401) setSetupError(`The admin server isn't reachable (${err.message}).`);
      setSession(null);
    }
  }, []);

  useEffect(() => {
    document.title = 'Admin — MakoArchive';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    void check();
  }, [check]);

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pb-32 pt-6">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div>
          <a href="/" className="font-serif text-2xl">
            MakoArchive
          </a>
          <p className="text-xs text-neutral-500">{tab === 'add' ? 'Add a product from a link' : tab === 'categories' ? 'Put products in categories' : 'See and remove products'}</p>
        </div>
        {session && session !== 'checking' && (
          <button
            className="text-xs text-neutral-500 underline"
            onClick={async () => {
              await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
              setSession(null);
            }}
          >
            Sign out
          </button>
        )}
      </header>
      {session === 'checking' ? (
        <p className="text-sm text-neutral-500">Loading…</p>
      ) : session ? (
        <>
          <nav className="mb-6 flex gap-2" aria-label="Admin sections">
            {(
              [
                ['add', 'Add a product'],
                ['categories', 'Categories'],
                ['products', 'Products'],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={`rounded-full border px-4 py-2 text-sm font-semibold ${
                  tab === id ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink' : 'border-line dark:border-line-dark'
                }`}
              >
                {name}
              </button>
            ))}
          </nav>
          {/* Kept mounted so a half-finished product survives a look at the other tab. */}
          <div hidden={tab !== 'add'}>
            <Creator session={session} onSignedOut={() => setSession(null)} />
          </div>
          {tab === 'categories' && <Categories session={session} onSignedOut={() => setSession(null)} />}
          {tab === 'products' && <Products session={session} onSignedOut={() => setSession(null)} />}
        </>
      ) : setupError ? (
        <Notice tone="bad">
          <p className="font-semibold">{setupError}</p>
          <p className="mt-2">
            In Cloudflare go to Workers &amp; Pages → makoarchive → Settings → Variables and Secrets, pick the right environment
            ({window.location.hostname === 'makoarchive.pages.dev' ? 'Production' : 'Preview'} for this address), and add the secrets
            ADMIN_PASSWORD and GITHUB_TOKEN. Cloudflare only uses new secrets after the next deploy, so redeploy (or ask Claude to)
            after saving.
          </p>
        </Notice>
      ) : (
        <Login onDone={check} />
      )}
    </div>
  );
}

/** The category <option>s, named as shoppers see them. */
function CategoryOptions() {
  return (
    <>
      {CATEGORY_IDS.map((c) => (
        <option key={c} value={c}>
          {categoryLabel(c)}
        </option>
      ))}
    </>
  );
}

/** Switches a draft's category, and swaps in that category's sub-category, weight and sizes unless they were edited. */
function withCategory(d: AlbumDraft, category: AlbumDraft['category']): AlbumDraft {
  const was = categoryDefaults(d.category);
  const now = categoryDefaults(category);
  const same = (a: string[], b: string[]) => a.join('|') === b.join('|');
  return {
    ...d,
    category,
    subCategory: !d.subCategory.trim() || d.subCategory === was.subCategory || d.subCategory === 'New in' ? now.subCategory : d.subCategory,
    weightGrams: d.weightGrams === was.weightGrams ? now.weightGrams : d.weightGrams,
    sizes: same(d.sizes, was.sizes) || same(d.sizes, ['One size']) ? now.sizes : d.sizes,
  };
}

/** Every product with a category picker: change some, then save them all in one go. */
function Categories({ session, onSignedOut }: { session: Session; onSignedOut: () => void }) {
  const [products, setProducts] = useState<ListedProduct[] | null>(null);
  const [edits, setEdits] = useState<Record<string, { category: string; subCategory: string }>>({});
  const [show, setShow] = useState('all');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ commitUrl: string; branch: string; count: number } | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setProducts((await api<{ products: ListedProduct[] }>('/api/admin/categories')).products);
      setEdits({});
    } catch (e) {
      if ((e as { status?: number }).status === 401) onSignedOut();
      setError((e as Error).message);
    }
  }, [onSignedOut]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = (p: ListedProduct) => edits[p.slug] ?? { category: p.category, subCategory: p.subCategory };
  const changes = (products ?? [])
    .filter((p) => edits[p.slug] && (edits[p.slug].category !== p.category || edits[p.slug].subCategory.trim() !== p.subCategory))
    .map((p) => ({ slug: p.slug, ...edits[p.slug] }));

  const setCategory = (p: ListedProduct, category: string) => {
    const was = current(p);
    // Swap in the new category's usual sub-category, unless it was typed by hand.
    const autoSub = !was.subCategory.trim() || was.subCategory === categoryDefaults(was.category).subCategory || was.subCategory === 'New in';
    setEdits((e) => ({ ...e, [p.slug]: { category, subCategory: autoSub ? categoryDefaults(category).subCategory : was.subCategory } }));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const out = await api<{ commitUrl: string; branch: string }>('/api/admin/categories', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ changes }),
      });
      setSaved({ ...out, count: changes.length });
      setProducts((ps) => ps?.map((p) => (edits[p.slug] ? { ...p, ...edits[p.slug], subCategory: edits[p.slug].subCategory.trim() } : p)) ?? ps);
      setEdits({});
    } catch (e) {
      if ((e as { status?: number }).status === 401) onSignedOut();
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!products) return error ? <Notice tone="bad">{error}</Notice> : <p className="text-sm text-neutral-500">Loading products…</p>;

  const counts = new Map<string, number>();
  products.forEach((p) => counts.set(p.category, (counts.get(p.category) ?? 0) + 1));
  const shown = [...products].reverse().filter((p) => show === 'all' || p.category === show);

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">
        Pick a new category for any product, then press Save. Every change is saved in one go, and the shop updates a minute or two
        later. A category only shows in the shop once it has a product.
      </p>
      {!session.githubReady && <Notice tone="warn">GITHUB_TOKEN is not set in Cloudflare yet, so Save can’t store changes.</Notice>}
      <div>
        <label className={label}>Show</label>
        <select className={input} value={show} onChange={(e) => setShow(e.target.value)}>
          <option value="all">All products ({products.length})</option>
          {CATEGORY_IDS.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)} ({counts.get(c) ?? 0})
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 && <p className="text-sm text-neutral-500">No products in this category yet.</p>}
      <ul className="divide-y divide-line dark:divide-line-dark">
        {shown.map((p) => {
          const c = current(p);
          return (
            <li key={p.slug} className="flex gap-3 py-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-studio dark:bg-studio-dark">
                {p.thumb && <img src={p.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <a href={`/item/${p.slug}`} target="_blank" rel="noreferrer" className="block truncate text-sm font-semibold">
                  {p.title}
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <select aria-label="Category" className={input} value={c.category} onChange={(e) => setCategory(p, e.target.value)}>
                    <CategoryOptions />
                  </select>
                  <input
                    aria-label="Sub-category"
                    className={input}
                    value={c.subCategory}
                    onChange={(e) => setEdits((ed) => ({ ...ed, [p.slug]: { ...c, subCategory: e.target.value } }))}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <Notice tone="bad">{error}</Notice>}
      {saved && changes.length === 0 && (
        <Notice tone="good">
          Saved {saved.count === 1 ? '1 change' : `${saved.count} changes`} to {saved.branch}.{' '}
          <a href={saved.commitUrl} target="_blank" rel="noreferrer" className="underline">
            See the change
          </a>
          . The shop updates once Cloudflare has redeployed.
        </Notice>
      )}
      <div className="sticky bottom-4 flex gap-2">
        <button className={primary} disabled={!changes.length || saving || !session.githubReady} onClick={save}>
          {saving ? 'Saving…' : changes.length ? `Save ${changes.length === 1 ? '1 change' : `${changes.length} changes`}` : 'Save'}
        </button>
        {changes.length > 0 && (
          <button className={ghost} disabled={saving} onClick={() => setEdits({})}>
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

function Products({ session, onSignedOut }: { session: Session; onSignedOut: () => void }) {
  const [products, setProducts] = useState<ListedProduct[] | null>(null);
  const [search, setSearch] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState<{ title: string; commitUrl: string } | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setProducts((await api<{ products: ListedProduct[] }>('/api/admin/categories')).products);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onSignedOut();
      setError((e as Error).message);
    }
  }, [onSignedOut]);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (p: ListedProduct) => {
    setRemoving(p.slug);
    setError('');
    setRemoved(null);
    try {
      const out = await api<{ commitUrl: string }>('/api/admin/remove', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug: p.slug }),
      });
      setProducts((ps) => ps?.filter((x) => x.slug !== p.slug) ?? ps);
      setRemoved({ title: p.title, commitUrl: out.commitUrl });
    } catch (e) {
      if ((e as { status?: number }).status === 401) onSignedOut();
      setError((e as Error).message);
    } finally {
      setRemoving(null);
      setAsking(null);
    }
  };

  if (!products) return error ? <Notice tone="bad">{error}</Notice> : <p className="text-sm text-neutral-500">Loading products…</p>;

  const term = search.trim().toLowerCase();
  const shown = [...products].reverse().filter((p) => !term || p.title.toLowerCase().includes(term) || p.slug.includes(term));

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">
        Every product on the site, newest first. Remove takes it off the shop and deletes its photos. The shop updates a minute or two
        later.
      </p>
      {!session.githubReady && <Notice tone="warn">GITHUB_TOKEN is not set in Cloudflare yet, so products can’t be removed.</Notice>}
      {removed && (
        <Notice tone="good">
          Removed “{removed.title}”.{' '}
          <a href={removed.commitUrl} target="_blank" rel="noreferrer" className="underline">
            See the change
          </a>
          . It disappears from the shop once Cloudflare has redeployed.
        </Notice>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
      <input className={input} placeholder={`Search ${products.length} products`} value={search} onChange={(e) => setSearch(e.target.value)} />
      {shown.length === 0 && <p className="text-sm text-neutral-500">No products found.</p>}
      <ul className="divide-y divide-line dark:divide-line-dark">
        {shown.map((p) => (
          <li key={p.slug} className="flex items-center gap-3 py-3">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-studio dark:bg-studio-dark">
              {p.thumb && <img src={p.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <a href={`/item/${p.slug}`} target="_blank" rel="noreferrer" className="block truncate text-sm font-semibold">
                {p.title}
              </a>
              <p className="truncate text-xs text-neutral-500">
                {categoryLabel(p.category)}
                {p.subCategory ? ` · ${p.subCategory}` : ''}
              </p>
            </div>
            {asking === p.slug ? (
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  disabled={removing !== null}
                  onClick={() => remove(p)}
                  className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {removing === p.slug ? 'Removing…' : 'Yes, remove'}
                </button>
                <button
                  type="button"
                  disabled={removing !== null}
                  onClick={() => setAsking(null)}
                  className="rounded-full border border-line px-3 py-1.5 text-xs dark:border-line-dark"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={removing !== null || !session.githubReady}
                onClick={() => setAsking(p.slug)}
                className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-red-600 disabled:opacity-50 dark:border-line-dark"
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notice({ tone, children }: { tone: 'bad' | 'warn' | 'good'; children: React.ReactNode }) {
  const cls = {
    bad: 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200',
    warn: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200',
    good: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await api('/api/admin/login', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ password }),
          });
          onDone();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className={label} htmlFor="pw">
        Admin password
      </label>
      <input id="pw" type="password" autoComplete="current-password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <Notice tone="bad">{error}</Notice>}
      <button className={`${primary} w-full`} disabled={!password || busy}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}

function Creator({ session, onSignedOut }: { session: Session; onSignedOut: () => void }) {
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<AlbumDraft | null>(null);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [githubError, setGithubError] = useState('');
  const [note, setNote] = useState('');
  // Yupoo albums found for a pasted Taobao / Weidian / 1688 link, and that link (kept as the source when one is picked).
  const [matches, setMatches] = useState<{ listing: string; list: YupooMatch[]; picked: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [whiteMode, setWhiteMode] = useState<'all' | 'cover' | 'none'>('all');
  const useWhite = whiteMode !== 'none';
  const [keepQc, setKeepQc] = useState(true);
  const [sizesText, setSizesText] = useState('');
  const [notesText, setNotesText] = useState('');
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [variantNote, setVariantNote] = useState('');
  const [publishing, setPublishing] = useState('');
  const [done, setDone] = useState<{ itemPath: string; commitUrl: string; title: string; branch: string } | null>(null);
  const runId = useRef(0);

  const handleAuth = useCallback(
    (e: unknown) => {
      if ((e as { status?: number }).status === 401) onSignedOut();
      return (e as Error).message;
    },
    [onSignedOut],
  );

  const reset = () => {
    runId.current++;
    photos.forEach((p) => {
      if (p.qcUrl) URL.revokeObjectURL(p.qcUrl);
      if (p.whiteUrl) URL.revokeObjectURL(p.whiteUrl);
    });
    setDraft(null);
    setPhotos([]);
    setError('');
    setNote('');
    setVariants([]);
    setVariantNote('');
    setDone(null);
  };

  const load = async (url: string, fromListing?: string) => {
    reset();
    if (!fromListing) setMatches(null);
    if (!url.trim()) return;
    setLoading(true);
    const run = runId.current;
    let autoPick = '';
    try {
      const q = new URLSearchParams({ url: url.trim(), ...(fromListing ? { source: fromListing } : {}) });
      const res = await api<{ draft: AlbumDraft; note?: string; variantNote?: string; yupooMatches?: YupooMatch[]; existingSlugs: string[]; githubError: string }>(
        `/api/admin/album?${q}`,
      );
      if (run !== runId.current) return;
      if (fromListing) setMatches((m) => (m ? { ...m, picked: url } : m));
      else if (res.yupooMatches?.length) {
        setMatches({ listing: url.trim(), list: res.yupooMatches, picked: '' });
        // Only one album names this listing: use its photos straight away.
        if (res.yupooMatches.length === 1) autoPick = res.yupooMatches[0].albumUrl;
      }
      if (autoPick) return;
      setDraft(res.draft);
      setSlugs(res.existingSlugs);
      setGithubError(res.githubError);
      setNote(res.note ?? '');
      setSizesText(res.draft.sizes.join(', '));
      setNotesText(res.draft.notes.join('\n'));
      const list: Photo[] = res.draft.photos.map((p, i) => ({ key: `${i}-${p.id}`, src: p, status: 'waiting', include: true }));
      // Variants: reuse an album photo when the listing's picture is the same file, else keep its picture as a swatch.
      const rows: VariantRow[] = (res.draft.variants ?? []).map((v, i) => {
        if (!v.image) return { id: `v${i}`, name: v.name };
        const same = list.find((p) => p.src && (p.src.original === v.image || p.src.big === v.image));
        if (same) return { id: `v${i}`, name: v.name, photoKey: same.key };
        const key = `swatch-${i}`;
        list.push({ key, src: { id: key, original: v.image, big: v.image }, status: 'waiting', include: true, role: 'swatch' });
        return { id: `v${i}`, name: v.name, photoKey: key };
      });
      setVariants(rows);
      setVariantNote(res.variantNote ?? '');
      setPhotos(list);
      void processPhotos(list, res.draft.referer, run);
    } catch (e) {
      setError(handleAuth(e));
    } finally {
      setLoading(false);
    }
    if (autoPick) void load(autoPick, url.trim());
  };

  const processPhotos = async (list: Photo[], referer: string, run: number) => {
    const update = (key: string, patch: Partial<Photo>) =>
      run === runId.current && setPhotos((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
    for (const p of list) {
      if (run !== runId.current) return;
      update(p.key, { status: 'loading' });
      try {
        let source: Blob;
        if (p.file) source = p.file;
        else {
          const q = new URLSearchParams({ big: p.src!.big, original: p.src!.original, ref: referer });
          const res = await fetch(`/api/admin/photo?${q}`, { credentials: 'same-origin' });
          if (!res.ok) throw new Error(String(res.status));
          source = await res.blob();
        }
        const bmp = await createImageBitmap(source);
        const qc = await qcJpeg(bmp);
        let white: Blob | null = null;
        try {
          white = await whiteJpeg(bmp);
        } catch {
          white = null;
        }
        bmp.close();
        update(p.key, {
          status: 'ready',
          qc,
          white,
          qcUrl: URL.createObjectURL(qc),
          whiteUrl: white ? URL.createObjectURL(white) : undefined,
        });
      } catch {
        update(p.key, { status: 'failed', include: false });
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  const set = <K extends keyof AlbumDraft>(k: K, v: AlbumDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  // The link name follows the title until it is edited by hand.
  const setTitle = (title: string) => {
    if (!draft) return;
    const follow = !draft.slug || draft.slug === slugify(draft.title) || /^product-\d+$/.test(draft.slug);
    let next = { ...draft, title, slug: follow && /[a-z0-9]/i.test(title) ? slugify(title) : draft.slug };
    // A listing that couldn't be read has no guessed category yet: guess it from the typed title.
    const guess = guessCategory(title);
    if (!draft.rawTitle && guess !== draft.category) {
      next = withCategory(next, guess);
      if (sizesText === draft.sizes.join(', ')) setSizesText(next.sizes.join(', '));
    }
    setDraft(next);
  };

  const addFiles = (files: FileList | null) => {
    if (!files?.length || !draft) return;
    const added: Photo[] = [...files]
      .filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name))
      .map((f, i) => ({ key: `file-${Date.now()}-${i}`, file: f, status: 'waiting', include: true }));
    setPhotos((ps) => [...ps, ...added]);
    void processPhotos(added, draft.referer, runId.current);
  };

  const gallery = photos.filter((p) => p.role !== 'swatch');
  const chosen = gallery.filter((p) => p.include && p.status === 'ready');
  /** Whether this photo goes on the site with a white background. */
  const isWhite = (p: Photo) => whiteMode === 'all' || (whiteMode === 'cover' && p.key === chosen[0]?.key);
  const photoUrl = (p?: Photo) => (p ? (isWhite(p) && p.whiteUrl ? p.whiteUrl : p.qcUrl) : undefined);
  const stillWorking = photos.some((p) => p.status === 'waiting' || p.status === 'loading');
  const slugTaken = !!draft && slugs.includes(draft.slug);
  const slugBad = !!draft && !SLUG_RE.test(draft.slug);
  const readyCount = photos.filter((p) => p.status === 'ready').length;

  const blockers = useMemo(() => {
    const b: string[] = [];
    if (!draft) return b;
    if (!session.githubReady) b.push('GITHUB_TOKEN is not set in Cloudflare yet, so Publish can’t save.');
    if (!draft.title.trim()) b.push('Add a title.');
    if (slugTaken) b.push('That link name is already used by another product.');
    if (slugBad) b.push('The link name may only use a-z, 0-9 and dashes.');
    if (!chosen.length) b.push('Pick at least one photo.');
    if (stillWorking) b.push('Photos are still being prepared…');
    return b;
  }, [draft, session.githubReady, slugTaken, slugBad, chosen.length, stillWorking]);

  const publish = async () => {
    if (!draft || blockers.length) return;
    setError('');
    try {
      const uploaded: { name: string; qcSha: string; whiteSha?: string; variantOnly?: boolean }[] = [];
      const upload = async (blob: Blob) =>
        (await api<{ sha: string }>('/api/admin/blob', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob })).sha;
      // Gallery photos first, then the swatch pictures that a variant uses.
      const usedKeys = new Set(variants.filter((v) => v.name.trim()).map((v) => v.photoKey));
      const swatches = photos.filter((p) => p.role === 'swatch' && p.status === 'ready' && usedKeys.has(p.key));
      const toSend = [...chosen, ...swatches];
      const nameOf = new Map<string, string>();
      for (let i = 0; i < toSend.length; i++) {
        setPublishing(`Uploading photo ${i + 1} of ${toSend.length}…`);
        const p = toSend[i];
        const name = `${String(i + 1).padStart(2, '0')}.jpg`;
        const qcSha = await upload(p.qc!);
        const whiteSha = isWhite(p) && p.white ? await upload(p.white) : undefined;
        uploaded.push({ name, qcSha, whiteSha, ...(p.role === 'swatch' ? { variantOnly: true } : {}) });
        nameOf.set(p.key, name);
      }
      setPublishing('Saving the product…');
      const item: PublishItem = {
        albumUrl: draft.albumUrl,
        title: draft.title,
        slug: draft.slug,
        category: draft.category,
        subCategory: draft.subCategory,
        tier: draft.tier,
        priceCny: Number(draft.priceCny) || 0,
        weightGrams: Number(draft.weightGrams) || 0,
        sizes: sizesText.split(/[,\n]/).map((s) => s.trim()).filter(Boolean),
        sourceUrl: draft.sourceUrl,
        notes: notesText.split('\n').map((s) => s.trim()).filter(Boolean),
        variants: variants
          .filter((v) => v.name.trim())
          .map((v) => ({ name: v.name.trim(), ...(v.photoKey && nameOf.get(v.photoKey) ? { photo: nameOf.get(v.photoKey) } : {}) })),
      };
      const out = await api<{ itemPath: string; commitUrl: string; branch: string }>('/api/admin/publish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ item, photos: uploaded, useWhite, keepQc }),
      });
      setDone({ ...out, title: draft.title });
      setSlugs((s) => [...s, draft.slug]);
    } catch (e) {
      setError(handleAuth(e));
    } finally {
      setPublishing('');
    }
  };

  const makeCover = (key: string) =>
    setPhotos((ps) => {
      const copy = ps.slice();
      const [p] = copy.splice(
        copy.findIndex((x) => x.key === key),
        1,
      );
      return [{ ...p, include: true }, ...copy];
    });

  if (done)
    return (
      <div className="space-y-4">
        <Notice tone="good">
          <p className="font-semibold">“{done.title}” is saved.</p>
          <p className="mt-1">
            {done.branch === 'main'
              ? 'The site rebuilds itself now. It shows up in about 1–2 minutes.'
              : `It was saved to the "${done.branch}" branch, not the live site.`}
          </p>
        </Notice>
        <div className="flex flex-wrap gap-2">
          <a className={primary} href={done.itemPath}>
            Open product page
          </a>
          <a className={ghost} href={done.commitUrl} target="_blank" rel="noreferrer">
            See the change on GitHub
          </a>
          <button
            className={ghost}
            onClick={() => {
              reset();
              setLink('');
            }}
          >
            Add another
          </button>
        </div>
      </div>
    );

  return (
    <div className="space-y-6">
      {session.branch !== 'main' && <Notice tone="warn">Test mode: Publish saves to the “{session.branch}” branch, not the live site.</Notice>}
      {!session.githubReady && <Notice tone="warn">GITHUB_TOKEN isn’t set in Cloudflare yet. You can preview products, but Publish won’t work.</Notice>}

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void load(link);
        }}
      >
        <label className={label} htmlFor="link">
          Product link
        </label>
        <div className="flex gap-2">
          <input
            id="link"
            className={input}
            inputMode="url"
            placeholder="Yupoo, Taobao, Weidian or 1688 link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          {navigator.clipboard?.readText && (
            <button
              type="button"
              className={ghost}
              onClick={async () => {
                try {
                  const t = (await navigator.clipboard.readText()).trim();
                  setLink(t);
                  if (t) void load(t);
                } catch {
                  /* permission refused: they can paste by hand */
                }
              }}
            >
              Paste
            </button>
          )}
        </div>
        <button className={`${primary} w-full`} disabled={!link.trim() || loading}>
          {loading ? 'Reading the album…' : 'Load product'}
        </button>
      </form>

      {error && <Notice tone="bad">{error}</Notice>}

      {draft && (
        <div className="space-y-5">
          {note && <Notice tone={/didn.t let|no photos|No Yupoo/.test(note) ? 'warn' : 'good'}>{note}</Notice>}
          {matches && (
            <div>
              <label className={label}>Real photos on Yupoo</label>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {matches.list.map((m) => (
                  <button
                    key={m.albumUrl}
                    type="button"
                    disabled={loading}
                    onClick={() => void load(m.albumUrl, matches.listing)}
                    className={`w-32 shrink-0 overflow-hidden rounded-xl border text-left transition active:scale-[0.98] ${
                      matches.picked === m.albumUrl ? 'border-ink ring-2 ring-ink dark:border-paper dark:ring-paper' : 'border-line dark:border-line-dark'
                    }`}
                  >
                    <div className="aspect-square bg-neutral-100 dark:bg-neutral-800">
                      {m.cover && (
                        <img
                          className="h-full w-full object-cover"
                          loading="lazy"
                          alt=""
                          src={`/api/admin/photo?${new URLSearchParams({ big: m.cover, original: m.cover, ref: m.albumUrl })}`}
                        />
                      )}
                    </div>
                    <p className="line-clamp-2 px-2 pt-1.5 text-[11px] leading-tight">{m.title}</p>
                    <p className="px-2 pb-1.5 pt-0.5 text-[10px] text-neutral-500">{m.photoCount ? `${m.photoCount} photos` : m.store}</p>
                  </button>
                ))}
              </div>
              {matches.picked && (
                <button type="button" className="mt-1 text-xs text-neutral-500 underline" onClick={() => void load(matches.listing)}>
                  Back to the listing's own pictures
                </button>
              )}
            </div>
          )}
          {githubError && session.githubReady && <Notice tone="warn">Couldn’t check existing products on GitHub: {githubError}</Notice>}
          <div>
            <label className={label}>Title</label>
            <input className={input} value={draft.title} onChange={(e) => setTitle(e.target.value)} />
            {draft.rawTitle && draft.rawTitle !== draft.title && <p className="mt-1 text-xs text-neutral-500">Album title: {draft.rawTitle}</p>}
          </div>
          <div>
            <label className={label}>Link name</label>
            <div className="flex gap-2">
              <input className={input} value={draft.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} />
              <button type="button" className={ghost} onClick={() => set('slug', slugify(draft.title))}>
                From title
              </button>
            </div>
            <p className={`mt-1 text-xs ${slugTaken || slugBad ? 'text-red-600' : 'text-neutral-500'}`}>
              {slugTaken ? 'Already used by another product: change it (e.g. add -v2).' : `makoarchive.pages.dev/item/${draft.slug}`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Price (¥ CNY)</label>
              <input
                className={input}
                inputMode="decimal"
                value={String(draft.priceCny)}
                onChange={(e) => set('priceCny', e.target.value.replace(/[^\d.]/g, '') as unknown as number)}
              />
              <p className="mt-1 text-xs text-neutral-500">
                ≈ ${(Number(draft.priceCny) / USD_TO_CNY || 0).toFixed(0)} · guessed from the album title
              </p>
            </div>
            <div>
              <label className={label}>Weight (g)</label>
              <input
                className={input}
                inputMode="numeric"
                value={String(draft.weightGrams)}
                onChange={(e) => set('weightGrams', e.target.value.replace(/\D/g, '') as unknown as number)}
              />
            </div>
          </div>
          <div>
            <label className={label}>Tier</label>
            <div className="flex flex-wrap gap-2">
              {TIER_IDS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => set('tier', t)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold ${
                    draft.tier === t ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink' : 'border-line dark:border-line-dark'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Category</label>
              <select
                className={input}
                value={draft.category}
                onChange={(e) => {
                  const next = withCategory(draft, e.target.value as AlbumDraft['category']);
                  setDraft(next);
                  if (sizesText === draft.sizes.join(', ')) setSizesText(next.sizes.join(', '));
                }}
              >
                <CategoryOptions />
              </select>
            </div>
            <div>
              <label className={label}>Sub-category</label>
              <input className={input} value={draft.subCategory} onChange={(e) => set('subCategory', e.target.value)} />
            </div>
          </div>
          <div>
            <label className={label}>Sizes (comma separated)</label>
            <input className={input} value={sizesText} onChange={(e) => setSizesText(e.target.value)} />
          </div>
          <div>
            <label className={label}>Source link (Weidian / Taobao / 1688)</label>
            <input className={input} inputMode="url" value={draft.sourceUrl} onChange={(e) => set('sourceUrl', e.target.value)} />
            <p className={`mt-1 text-xs ${draft.sourceUrl ? 'text-neutral-500' : 'text-red-600'}`}>
              {draft.sourceUrl ? (
                <a href={draft.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                  Open it to check
                </a>
              ) : (
                'Not found in the album. Paste it here, or the Buy buttons won’t work.'
              )}
            </p>
          </div>
          <div>
            <label className={label}>Notes (one per line)</label>
            <textarea className={`${input} min-h-[80px]`} value={notesText} onChange={(e) => setNotesText(e.target.value)} />
          </div>

          <div>
            <span className={label}>Colours / variants · {variants.filter((v) => v.name.trim()).length || 'none'}</span>
            {variantNote && <p className="mb-2 text-xs text-neutral-500">{variantNote}</p>}
            <p className="mb-3 text-xs text-neutral-500">
              Each one becomes a swatch on the product page. Pick the photo that shows it. Leave this empty for a product with one colour.
            </p>
            <div className="space-y-3">
              {variants.map((v) => {
                const own = photos.find((p) => p.key === v.photoKey);
                const options = [...(own?.role === 'swatch' && own.status === 'ready' ? [own] : []), ...gallery.filter((p) => p.status === 'ready' && p.include)];
                return (
                  <div key={v.id} className="rounded-xl border border-line p-2.5 dark:border-line-dark">
                    <div className="flex items-center gap-2">
                      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-studio dark:bg-studio-dark">
                        {photoUrl(own) && <img src={photoUrl(own)} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <input
                        className={input}
                        placeholder="Colour name, e.g. Black / White"
                        value={v.name}
                        onChange={(e) => setVariants((vs) => vs.map((x) => (x.id === v.id ? { ...x, name: e.target.value } : x)))}
                      />
                      <button
                        type="button"
                        aria-label="Remove"
                        className="shrink-0 px-2 text-lg text-neutral-500"
                        onClick={() => setVariants((vs) => vs.filter((x) => x.id !== v.id))}
                      >
                        ×
                      </button>
                    </div>
                    {options.length > 0 && (
                      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
                        {options.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => setVariants((vs) => vs.map((x) => (x.id === v.id ? { ...x, photoKey: p.key } : x)))}
                            className={`h-11 w-11 shrink-0 overflow-hidden rounded-md border-2 ${
                              p.key === v.photoKey ? 'border-ink dark:border-paper' : 'border-transparent opacity-60'
                            }`}
                          >
                            <img src={photoUrl(p)} alt="" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className={`${ghost} mt-3 w-full`}
              onClick={() => setVariants((vs) => [...vs, { id: `v-${Date.now()}`, name: '', photoKey: chosen[0]?.key }])}
            >
              + Add a colour / variant
            </button>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className={label}>
                Photos · {chosen.length} picked{stillWorking ? ` · preparing ${readyCount + 1} of ${photos.length}…` : ''}
              </span>
              <div className="flex flex-col items-end gap-1">
                <label className="flex items-center gap-2 whitespace-nowrap text-sm">
                  White backgrounds
                  <select
                    className="rounded-lg border border-line bg-transparent px-2 py-1 text-sm dark:border-line-dark"
                    value={whiteMode}
                    onChange={(e) => setWhiteMode(e.target.value as 'all' | 'cover' | 'none')}
                  >
                    <option value="all">All photos</option>
                    <option value="cover">Cover only</option>
                    <option value="none">None</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 whitespace-nowrap text-sm">
                  <input type="checkbox" checked={keepQc} onChange={(e) => setKeepQc(e.target.checked)} />
                  Keep as QC pics
                </label>
              </div>
            </div>
            <p className="mb-3 text-xs text-neutral-500">
              Tap a photo to leave it out. The first photo is the thumbnail.{' '}
              {keepQc ? 'The originals are also shown as QC photos.' : 'No QC photos: the product page won’t have a QC section.'}
            </p>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button type="button" className={`${ghost} mb-3 w-full`} onClick={() => fileInput.current?.click()}>
              + Add photos from your phone
            </button>
            <div className="grid grid-cols-3 gap-2">
              {gallery.map((p, i) => {
                const url = photoUrl(p);
                return (
                  <div key={p.key} className="relative">
                    <button
                      type="button"
                      disabled={p.status !== 'ready'}
                      onClick={() => setPhotos((ps) => ps.map((x) => (x.key === p.key ? { ...x, include: !x.include } : x)))}
                      className={`block aspect-square w-full overflow-hidden rounded-xl border bg-studio dark:bg-studio-dark ${
                        p.include && p.status === 'ready' ? 'border-ink dark:border-paper' : 'border-line opacity-35 dark:border-line-dark'
                      }`}
                    >
                      {url ? (
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center text-xs text-neutral-500">
                          {p.status === 'failed' ? 'Failed' : '…'}
                        </span>
                      )}
                    </button>
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/70 px-1.5 text-[11px] font-semibold text-white">
                      {i === 0 ? 'Cover' : i + 1}
                    </span>
                    {isWhite(p) && p.status === 'ready' && !p.white && (
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1 text-[10px] text-white">Not white</span>
                    )}
                    {i > 0 && p.status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => makeCover(p.key)}
                        title="Make this the cover"
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 px-2 text-[11px] font-semibold text-ink shadow"
                      >
                        ★
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur dark:border-line-dark dark:bg-ink/95">
            <div className="mx-auto max-w-2xl">
              {blockers.length > 0 && !publishing && <p className="mb-2 text-xs text-neutral-500">{blockers[0]}</p>}
              <button className={`${primary} w-full`} disabled={!!publishing || blockers.length > 0} onClick={publish}>
                {publishing || `Publish ${chosen.length} photo${chosen.length === 1 ? '' : 's'} to the site`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
