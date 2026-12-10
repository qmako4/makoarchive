import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BottomTabs } from './components/BottomTabs';
import { CategoryStrip } from './components/CategoryStrip';
import { Footer } from './components/Footer';
import { HaulDrawer } from './components/HaulDrawer';
import { HeartIcon, SparkleIcon, TrendIcon } from './components/Icons';
import { LinkConverterModal } from './components/LinkConverterModal';
import { MenuSheet } from './components/MenuSheet';
import { Navbar } from './components/Navbar';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductGrid } from './components/ProductCard';
import { ReviewsView } from './components/ReviewsView';
import { Shelf } from './components/Shelf';
import { Toast } from './components/Toast';
import { useApp } from './context/AppContext';
import { CATEGORIES, getItemBySlug, ITEMS } from './data/items';
import { itemPath, useRouter } from './lib/router';
import type { CategoryId, Item, QualityTier } from './types';

/** Below this many pieces the home page shows one simple grid instead of three shelves. */
const SHELF_MIN = 6;

const TIERS: Array<QualityTier | 'ALL'> = ['ALL', 'STANDARD', 'TOP', '1:1', 'BUDGET'];

/** Small deterministic hash so the "Trending" shelf differs per agent. */
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

type Sort = 'featured' | 'best' | 'new';

export default function App() {
  const { route, navigate, back } = useRouter();
  const { agent, favorites } = useApp();
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [tier, setTier] = useState<QualityTier | 'ALL'>('ALL');
  const [sort, setSort] = useState<Sort>('featured');
  const [query, setQuery] = useState('');
  const scrollMemo = useRef<Record<string, number>>({});

  const go = useCallback(
    (path: string) => {
      scrollMemo.current[route.name] = window.scrollY;
      navigate(path);
    },
    [navigate, route.name],
  );

  const openItem = useCallback((item: Item) => go(itemPath(item.slug)), [go]);

  const goHome = useCallback(() => {
    if (route.name === 'catalog') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollMemo.current.catalog = 0;
    navigate('/');
  }, [navigate, route.name]);

  const goCategory = useCallback(
    (c: CategoryId) => {
      setCategory(c);
      setTier('ALL');
      setQuery('');
      scrollMemo.current.browse = 0;
      navigate('/catalog');
    },
    [navigate],
  );

  const viewAll = (s: Sort) => {
    setSort(s);
    setTier('ALL');
    scrollMemo.current.browse = 0;
    navigate('/catalog');
  };

  const onQuery = (q: string) => {
    setQuery(q);
    if (q.trim() && route.name !== 'browse') {
      scrollMemo.current.browse = 0;
      navigate('/catalog');
    }
  };

  // Restore scroll per view; item pages always open at the top.
  const routeKey = route.name === 'item' ? `item:${route.slug}` : route.name;
  useLayoutEffect(() => {
    window.scrollTo(0, route.name === 'item' ? 0 : scrollMemo.current[route.name] ?? 0);
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentItem = route.name === 'item' ? getItemBySlug(route.slug) : undefined;

  useEffect(() => {
    const titles: Record<string, string> = { browse: 'Catalog', reviews: 'QC reviews', favorites: 'Favorites' };
    document.title = currentItem
      ? `${currentItem.title} — MakoArchive`
      : titles[route.name]
        ? `${titles[route.name]} — MakoArchive`
        : 'MakoArchive — The best curated Taobao finds';
  }, [currentItem, route.name]);

  const inCategory = useMemo(() => (category === 'all' ? ITEMS : ITEMS.filter((i) => i.category === category)), [category]);
  const bestSellers = useMemo(() => inCategory.filter((i) => i.bestSeller).slice(0, 10), [inCategory]);
  // Newest entries are appended to the end of data/items.ts.
  const newArrivals = useMemo(() => [...inCategory].reverse().slice(0, 10), [inCategory]);
  const trending = useMemo(
    () =>
      [...inCategory]
        .map((i) => ({ i, score: i.clicks * (1 + (hash(agent.id + i.id) % 40) / 100) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((x) => x.i),
    [inCategory, agent.id],
  );

  // Only offer tiers that some piece in this category actually has.
  const tiersShown = useMemo(() => TIERS.filter((t) => t === 'ALL' || inCategory.some((i) => i.tier === t)), [inCategory]);
  useEffect(() => {
    if (!tiersShown.includes(tier)) setTier('ALL');
  }, [tiersShown, tier]);

  const catalogue = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = inCategory.filter((i) => {
      if (tier !== 'ALL' && i.tier !== tier) return false;
      if (!q || /^https?:\/\//.test(q)) return true;
      const label = CATEGORIES.find((c) => c.id === i.category)?.label ?? '';
      return [i.title, i.subCategory, label, ...i.variants.map((v) => v.name)].join(' ').toLowerCase().includes(q);
    });
    if (sort === 'best') list = [...list].sort((a, b) => Number(!!b.bestSeller) - Number(!!a.bestSeller) || b.clicks - a.clicks);
    if (sort === 'new') list = [...list].reverse();
    return list;
  }, [inCategory, tier, query, sort]);

  const favItems = useMemo(() => favorites.map((id) => ITEMS.find((i) => i.id === id)).filter((i): i is Item => !!i), [favorites]);

  const chip = (on: boolean) =>
    `h-9 shrink-0 rounded-full border px-4 text-[11.5px] font-semibold uppercase tracking-label transition ${
      on
        ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink'
        : 'border-line text-black/60 hover:border-black/30 dark:border-line-dark dark:text-white/60 dark:hover:border-white/30'
    }`;

  const categories = (
    <div className="border-b border-line dark:border-line-dark">
      <div className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6 lg:px-8">
        <CategoryStrip active={category} onChange={setCategory} />
      </div>
    </div>
  );

  let view: JSX.Element;
  if (route.name === 'item') {
    view = currentItem ? (
      <ProductDetailView key={currentItem.id} item={currentItem} onBack={back} onOpen={openItem} onCategory={goCategory} />
    ) : (
      <div className="mx-auto max-w-xl px-4 py-32 text-center">
        <h1 className="font-serif text-5xl">
          Not in the <em className="italic">archive</em>
        </h1>
        <p className="mt-3 text-black/55 dark:text-white/55">That item may have been removed or the link is wrong.</p>
        <button type="button" onClick={goHome} className="mt-8 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper dark:bg-paper dark:text-ink">
          Back home
        </button>
      </div>
    );
  } else if (route.name === 'reviews') {
    view = <ReviewsView onOpen={openItem} />;
  } else if (route.name === 'favorites') {
    view = (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="py-10 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-black/45 dark:text-white/45">Saved on this device</p>
          <h1 className="mt-3 font-serif text-[2.6rem] leading-none tracking-tight sm:text-[3.4rem]">
            Your <em className="italic">favorites</em>
          </h1>
        </div>
        {favItems.length > 0 ? (
          <ProductGrid items={favItems} onOpen={openItem} />
        ) : (
          <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center dark:border-line-dark">
            <HeartIcon width={28} height={28} className="mx-auto text-black/35 dark:text-white/35" />
            <p className="mt-3 font-serif text-3xl">Nothing saved yet</p>
            <p className="mt-2 text-[13.5px] text-black/55 dark:text-white/55">Tap the heart on any piece to keep it here.</p>
            <button type="button" onClick={() => go('/catalog')} className="mt-6 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper dark:bg-paper dark:text-ink">
              Browse the catalog
            </button>
          </div>
        )}
      </div>
    );
  } else if (route.name === 'browse') {
    const searching = query.trim().length > 0;
    view = (
      <>
        {categories}
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 py-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-black/45 dark:text-white/45">
                {catalogue.length} {catalogue.length === 1 ? 'piece' : 'pieces'}
                {category !== 'all' && ` · ${CATEGORIES.find((c) => c.id === category)?.label}`}
              </p>
              <h1 className="mt-2 font-serif text-[2.4rem] leading-none tracking-tight sm:text-[2.9rem]">
                {searching ? (
                  <>
                    Results for &ldquo;<em className="italic">{query.trim()}</em>&rdquo;
                  </>
                ) : sort === 'best' ? (
                  <>
                    Best <em className="italic">sellers</em>
                  </>
                ) : sort === 'new' ? (
                  <>
                    New <em className="italic">arrivals</em>
                  </>
                ) : (
                  <em className="italic">Catalog</em>
                )}
              </h1>
            </div>
            {tiersShown.length > 2 && (
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Quality tier">
              {tiersShown.map((t) => (
                <button key={t} type="button" onClick={() => setTier(t)} aria-pressed={tier === t} className={chip(tier === t)}>
                  {t === 'ALL' ? 'All' : t}
                </button>
              ))}
            </div>
            )}
          </div>
          {catalogue.length > 0 ? (
            <ProductGrid items={catalogue} onOpen={openItem} />
          ) : (
            <div className="rounded-2xl border border-dashed border-line py-16 text-center dark:border-line-dark">
              <p className="font-serif text-3xl">Nothing matches — yet.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setTier('ALL');
                  setCategory('all');
                  setSort('featured');
                }}
                className="mt-4 text-[13px] underline underline-offset-4"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </>
    );
  } else {
    view = (
      <>
        {categories}
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <section className="pb-2 pt-9 text-center sm:pt-12">
            <h1 className="font-serif text-[2.35rem] leading-[1.05] tracking-tight sm:text-[3.6rem]">
              The best curated Taobao <em className="italic">finds</em>
            </h1>
            <p className="mt-2.5 text-[15px] text-black/55 dark:text-white/55">Hand-picked pieces with real QC photos and one-tap links to {agent.name}.</p>
          </section>

          {inCategory.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-dashed border-line px-6 py-16 text-center dark:border-line-dark">
              <p className="font-serif text-3xl">New pieces coming soon</p>
              <p className="mt-2 text-[13.5px] text-black/55 dark:text-white/55">
                {category === 'all' ? 'The first finds are being added. Check back shortly.' : 'Nothing in this category yet.'}
              </p>
              {category !== 'all' && (
                <button type="button" onClick={() => setCategory('all')} className="mt-4 text-[13px] underline underline-offset-4">
                  Show everything
                </button>
              )}
            </div>
          ) : inCategory.length < SHELF_MIN ? (
            <section className="pt-8">
              <div className="mb-5 flex items-center gap-3 text-black/50 dark:text-white/50">
                <SparkleIcon width={17} height={17} />
                <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.28em]">Just added</p>
                <span className="h-px flex-1 bg-line dark:bg-line-dark" />
              </div>
              <ProductGrid items={newArrivals} onOpen={openItem} />
            </section>
          ) : (
            <>
              {bestSellers.length > 0 && (
                <Shelf
                  icon={<TrendIcon width={17} height={17} />}
                  eyebrow="This week"
                  title="Best sellers"
                  items={bestSellers}
                  onOpen={openItem}
                  onViewAll={() => viewAll('best')}
                />
              )}
              <Shelf
                icon={<SparkleIcon width={17} height={17} />}
                eyebrow="Just added"
                title="New arrivals"
                items={newArrivals}
                onOpen={openItem}
                onViewAll={() => viewAll('new')}
              />
              <Shelf
                icon={<span className="block h-2 w-2 rounded-full" style={{ backgroundColor: agent.color }} />}
                eyebrow={`Trending on ${agent.name}`}
                title="Most clicked"
                items={trending}
                onOpen={openItem}
                onViewAll={() => viewAll('featured')}
              />
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-20 text-ink antialiased dark:bg-ink dark:text-paper md:pb-0">
      <Navbar onHome={goHome} activeView={route.name} query={query} onQuery={onQuery} onSearch={() => go('/catalog')} />
      <main>{view}</main>
      <Footer />
      <BottomTabs active={route.name} onNavigate={(p) => (p === '/' ? goHome() : go(p))} />
      <MenuSheet onNavigate={(p) => (p === '/' ? goHome() : go(p))} />
      <HaulDrawer onOpenItem={openItem} />
      <LinkConverterModal onOpenItem={openItem} />
      <Toast />
    </div>
  );
}
