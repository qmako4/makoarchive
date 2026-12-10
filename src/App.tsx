import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CategoryStrip } from './components/CategoryStrip';
import { Footer } from './components/Footer';
import { HaulDrawer } from './components/HaulDrawer';
import { HeroWall } from './components/HeroWall';
import { Marquee } from './components/Marquee';
import { LinkConverterModal } from './components/LinkConverterModal';
import { Navbar } from './components/Navbar';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductGrid } from './components/ProductCard';
import { Section } from './components/Section';
import { Toast } from './components/Toast';
import { useApp } from './context/AppContext';
import { CATEGORIES, getItemBySlug, ITEMS } from './data/items';
import { itemPath, useRouter } from './lib/router';
import type { CategoryId, Item, QualityTier } from './types';

const TIERS: Array<QualityTier | 'ALL'> = ['ALL', 'STANDARD', 'TOP', '1:1', 'BUDGET'];

/** Small deterministic hash so the "Trending" shelf differs per agent. */
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function App() {
  const { route, navigate, back } = useRouter();
  const { agent } = useApp();
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [tier, setTier] = useState<QualityTier | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const catalogScroll = useRef(0);

  const openItem = useCallback(
    (item: Item) => {
      if (route.name === 'catalog') catalogScroll.current = window.scrollY;
      navigate(itemPath(item.slug));
    },
    [navigate, route.name],
  );

  const goHome = useCallback(() => {
    if (route.name === 'catalog') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    catalogScroll.current = 0;
    navigate('/');
  }, [navigate, route.name]);

  const goCategory = useCallback(
    (c: CategoryId) => {
      setCategory(c);
      setTier('ALL');
      setQuery('');
      catalogScroll.current = -1; // signal: scroll to catalogue
      navigate('/');
    },
    [navigate],
  );

  // Scroll handling between views
  const routeKey = route.name === 'item' ? route.slug : 'catalog';
  useLayoutEffect(() => {
    if (route.name === 'item') {
      window.scrollTo(0, 0);
    } else if (catalogScroll.current === -1) {
      document.getElementById('catalogue')?.scrollIntoView({ block: 'start' });
      catalogScroll.current = 0;
    } else {
      window.scrollTo(0, catalogScroll.current);
    }
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentItem = route.name === 'item' ? getItemBySlug(route.slug) : undefined;

  useEffect(() => {
    document.title = currentItem ? `${currentItem.title} — MakoArchive` : 'MakoArchive — Find the best version faster';
  }, [currentItem]);

  const inCategory = useMemo(() => (category === 'all' ? ITEMS : ITEMS.filter((i) => i.category === category)), [category]);

  const bestSellers = useMemo(() => inCategory.filter((i) => i.bestSeller).slice(0, 5), [inCategory]);

  const trending = useMemo(
    () =>
      [...inCategory]
        .map((i) => ({ i, score: i.clicks * (1 + (hash(agent.id + i.id) % 40) / 100) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((x) => x.i),
    [inCategory, agent.id],
  );

  const catalogue = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inCategory.filter((i) => {
      if (tier !== 'ALL' && i.tier !== tier) return false;
      if (!q || /^https?:\/\//.test(q)) return true;
      const label = CATEGORIES.find((c) => c.id === i.category)?.label ?? '';
      return [i.title, i.subCategory, label, ...i.variants.map((v) => v.name)].join(' ').toLowerCase().includes(q);
    });
  }, [inCategory, tier, query]);

  const searching = query.trim().length > 0;

  return (
    <div className="min-h-screen bg-paper text-ink antialiased dark:bg-ink dark:text-paper">
      <Navbar onHome={goHome} activeView={route.name} />

      <main>
        {route.name === 'item' ? (
          currentItem ? (
            <ProductDetailView key={currentItem.id} item={currentItem} onBack={back} onOpen={openItem} onCategory={goCategory} />
          ) : (
            <div className="mx-auto max-w-xl px-4 py-32 text-center">
              <h1 className="font-serif text-5xl">
                Not in the <em className="italic">archive</em>
              </h1>
              <p className="mt-3 text-black/55 dark:text-white/55">That item may have been removed or the link is wrong.</p>
              <button type="button" onClick={goHome} className="mt-8 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper dark:bg-paper dark:text-ink">
                Back to catalog
              </button>
            </div>
          )
        ) : (
          <>
            <HeroWall query={query} onQuery={setQuery} items={ITEMS} onOpen={openItem} />

            <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
              <div className="pb-12 pt-10">
                <CategoryStrip active={category} onChange={setCategory} />
              </div>

              <div className="space-y-16">
                {!searching && bestSellers.length > 0 && (
                  <Section
                    eyebrow="This week"
                    title={
                      <>
                        Best <em className="italic">sellers</em>
                      </>
                    }
                  >
                    <ProductGrid items={bestSellers} onOpen={openItem} />
                  </Section>
                )}

                {!searching && trending.length > 0 && (
                  <Section
                    eyebrow={`Trending on ${agent.name}`}
                    title={
                      <>
                        Most <em className="italic">clicked</em>
                      </>
                    }
                    aside={
                      <span className="flex items-center gap-2 text-[12px] text-black/50 dark:text-white/50">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: agent.color }} />
                        Live from {agent.name} links
                      </span>
                    }
                  >
                    <ProductGrid items={trending} onOpen={openItem} />
                  </Section>
                )}

                {!searching && (
                  <div className="relative left-1/2 w-screen -translate-x-1/2">
                    <Marquee
                      items={[
                        <>QC-<em className="italic">checked</em></>,
                        <>Batch notes</>,
                        <>Six <em className="italic">agents</em></>,
                        <>One-tap links</>,
                        <>Haul <em className="italic">estimator</em></>,
                      ]}
                    />
                  </div>
                )}

                <Section
                  id="catalogue"
                  eyebrow="The full catalogue"
                  title={searching ? <>Results for &ldquo;<em className="italic">{query.trim()}</em>&rdquo;</> : <em className="italic">Explore</em>}
                  aside={
                    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Quality tier">
                      {TIERS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTier(t)}
                          aria-pressed={tier === t}
                          className={`h-9 shrink-0 rounded-full border px-4 text-[11.5px] font-semibold uppercase tracking-label transition ${
                            tier === t
                              ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink'
                              : 'border-line text-black/60 hover:border-black/30 dark:border-line-dark dark:text-white/60 dark:hover:border-white/30'
                          }`}
                        >
                          {t === 'ALL' ? 'All' : t}
                        </button>
                      ))}
                    </div>
                  }
                >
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
                        }}
                        className="mt-4 text-[13px] underline underline-offset-4"
                      >
                        Reset filters
                      </button>
                    </div>
                  )}
                </Section>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
      <HaulDrawer onOpenItem={openItem} />
      <LinkConverterModal onOpenItem={openItem} />
      <Toast />
    </div>
  );
}
