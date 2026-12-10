import { useMemo, useState } from 'react';
import { buildAgentUrl } from '../config/agents';
import { formatCny } from '../config/currencies';
import { useApp } from '../context/AppContext';
import { CATEGORIES, ITEMS } from '../data/items';
import { copyText } from '../lib/clipboard';
import type { CategoryId, Item } from '../types';
import { QcVerifiedPill, TierBadge } from './Badges';
import { ArrowLeft, ArrowUpRight, CameraIcon, ChevronDown, HeartIcon, PlusIcon, ShareIcon } from './Icons';
import { Lightbox } from './Lightbox';
import { ProductGrid } from './ProductCard';
import { SmartImage } from './SmartImage';

interface Props {
  item: Item;
  onBack: () => void;
  onOpen: (item: Item) => void;
  onCategory: (c: CategoryId) => void;
}

export function ProductDetailView({ item, onBack, onOpen, onCategory }: Props) {
  const { agent, price, addToHaul, notify, isFavorite, toggleFavorite } = useApp();
  const [variantIdx, setVariantIdx] = useState(0);
  const [main, setMain] = useState<{ src: string; filter?: string }>({
    src: item.variants[0]?.image ?? item.images[0],
    filter: item.variants[0]?.filter,
  });
  const [size, setSize] = useState<string | null>(item.sizes.length === 1 ? item.sizes[0] : null);
  const [sizeError, setSizeError] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const variant = item.variants[variantIdx];
  const category = CATEGORIES.find((c) => c.id === item.category);
  const buyUrl = buildAgentUrl(item.sourceUrl, agent.id);

  const related = useMemo(() => {
    const same = ITEMS.filter((i) => i.category === item.category && i.id !== item.id);
    const rest = ITEMS.filter((i) => i.category !== item.category && i.id !== item.id).sort((a, b) => b.clicks - a.clicks);
    return [...same, ...rest].slice(0, 5);
  }, [item]);

  const selectVariant = (i: number) => {
    setVariantIdx(i);
    setMain({ src: item.variants[i].image, filter: item.variants[i].filter });
  };

  const handleAdd = () => {
    if (!size) {
      setSizeError(true);
      return;
    }
    addToHaul({ itemId: item.id, variant: variant?.name ?? 'Default', size });
  };

  const share = async () => {
    const ok = await copyText(window.location.href);
    notify(ok ? 'Link copied to clipboard' : 'Could not copy link');
  };

  return (
    <div className="mx-auto max-w-[1320px] animate-fade-in px-4 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex flex-col gap-3 border-b border-line py-4 text-[12.5px] dark:border-line-dark sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-black/50 dark:text-white/50">
          <button type="button" onClick={onBack} className="hover:text-ink dark:hover:text-paper">
            Home
          </button>
          <span>/</span>
          <button type="button" onClick={() => onCategory(item.category)} className="hover:text-ink dark:hover:text-paper">
            {category?.label}
          </button>
          <span>/</span>
          <span>{item.subCategory}</span>
          <span>/</span>
          <span className="truncate font-medium text-ink dark:text-paper">{item.title}</span>
        </nav>
        <button
          type="button"
          onClick={onBack}
          className="hidden w-fit items-center gap-1.5 rounded-full border border-line px-3.5 sm:flex py-1.5 font-medium transition hover:border-black/30 dark:border-line-dark dark:hover:border-white/30"
        >
          <ArrowLeft width={14} height={14} /> Back to catalog
        </button>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 gap-8 py-6 sm:gap-10 sm:py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16 lg:py-12">
        {/* Left: gallery */}
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.04] dark:bg-studio-dark dark:ring-0">
            <SmartImage
              key={main.src + (main.filter ?? '')}
              src={main.src}
              filter={main.filter}
              alt={`${item.title} — ${variant?.name ?? ''}`}
              eager
              className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal"
            />
          </div>
          {item.images.length > 1 && (
            <div className="no-scrollbar -mx-4 mt-3 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-3 sm:px-0">
              {item.images.map((src, i) => {
                const on = main.src === src && !main.filter;
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setMain({ src })}
                    className={`aspect-square w-[68px] shrink-0 snap-start overflow-hidden rounded-xl bg-white transition dark:bg-studio-dark sm:w-24 ${
                      on ? 'ring-2 ring-ink dark:ring-paper' : 'opacity-70 ring-1 ring-black/5 hover:opacity-100 dark:ring-white/10'
                    }`}
                    aria-label={`View angle ${i + 1}`}
                  >
                    <SmartImage src={src} alt="" className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: details */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={item.tier} size="md" />
              {item.qcImages.length > 0 && <QcVerifiedPill />}
            </div>
            <div className="flex gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(item.id)}
              aria-pressed={isFavorite(item.id)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line transition hover:border-black/30 dark:border-line-dark dark:hover:border-white/30"
              aria-label={isFavorite(item.id) ? 'Remove from favorites' : 'Save to favorites'}
            >
              <HeartIcon width={16} height={16} className={isFavorite(item.id) ? 'fill-[#E11D48] stroke-[#E11D48]' : ''} />
            </button>
            <button
              type="button"
              onClick={share}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line transition hover:border-black/30 dark:border-line-dark dark:hover:border-white/30"
              aria-label="Copy link to this item"
              title="Copy link"
            >
              <ShareIcon width={15} height={15} />
            </button>
            </div>
          </div>

          <h1 className="mt-4 break-words font-serif text-[2.1rem] leading-[1.05] tracking-tight sm:mt-5 sm:text-[3.3rem]">{item.title}</h1>
          <p className="mt-2 text-[13px] text-black/50 dark:text-white/50">{item.subCategory}</p>

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[1.75rem] font-semibold tabular-nums tracking-tight">{price(item.priceCny)}</span>
            <span className="text-[13px] text-black/45 tabular-nums dark:text-white/45">
              {formatCny(item.priceCny)} CNY · ~{item.weightGrams.toLocaleString('en-GB')} g
            </span>
          </div>

          {/* Variant selector */}
          {item.variants.length > 0 && (
            <div className="mt-8">
              <p className="text-[12px] text-black/50 dark:text-white/50">
                Color / Batch: <span className="font-medium text-ink dark:text-paper">{variant?.name}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {item.variants.map((v, i) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => selectVariant(i)}
                    title={v.name}
                    aria-label={v.name}
                    aria-pressed={i === variantIdx}
                    className={`h-16 w-16 overflow-hidden rounded-xl bg-studio transition dark:bg-studio-dark ${
                      i === variantIdx
                        ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper dark:ring-paper dark:ring-offset-ink'
                        : 'ring-1 ring-black/[0.06] hover:ring-black/25 dark:ring-white/10 dark:hover:ring-white/30'
                    }`}
                  >
                    <SmartImage src={v.image} filter={v.filter} alt="" className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size selector */}
          <div className="mt-7">
            <div className="flex items-center justify-between">
              <p className="text-[12px] text-black/50 dark:text-white/50">
                Size{size ? <>: <span className="font-medium text-ink dark:text-paper">{size}</span></> : null}
              </p>
              {sizeError && !size && <p className="text-[12px] font-medium text-rose-600">Select a size first</p>}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
              {item.sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSize(s);
                    setSizeError(false);
                  }}
                  aria-pressed={size === s}
                  className={`h-11 min-w-[52px] rounded-full border px-3 sm:h-10 sm:px-4 text-[13px] font-medium tabular-nums transition ${
                    size === s
                      ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink'
                      : 'border-line hover:border-black/40 dark:border-line-dark dark:hover:border-white/40'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* CTAs */}
          <div className="mt-8 space-y-2.5">
            <a
              href={buyUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-white shadow-sm transition hover:brightness-110"
              style={{ backgroundColor: agent.color }}
            >
              Buy on {agent.name} <ArrowUpRight width={17} height={17} />
            </a>
            <button
              type="button"
              onClick={handleAdd}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full border border-ink/80 text-[14px] font-medium transition hover:bg-ink hover:text-paper dark:border-paper/70 dark:hover:bg-paper dark:hover:text-ink"
            >
              <PlusIcon width={16} height={16} /> Add to Haul Estimator
            </button>
            <p className="pt-1 text-center text-[11.5px] italic text-black/45 dark:text-white/45">
              Opens {agent.name} in a new tab · Not affiliated with brand
            </p>
          </div>

          {/* Notes */}
          <details open className="group mt-8 rounded-2xl border border-line bg-white/60 dark:border-line-dark dark:bg-white/[0.02]">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[13px] font-semibold">
              Batch &amp; Sizing Notes
              <ChevronDown width={16} height={16} className="transition group-open:rotate-180" />
            </summary>
            <ul className="space-y-2.5 px-5 pb-5 text-[13.5px] leading-relaxed text-black/65 dark:text-white/65">
              {item.notes.map((n) => (
                <li key={n} className="flex min-w-0 gap-2.5 break-words [overflow-wrap:anywhere]">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-current opacity-60" />
                  {n}
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      {/* QC Pictures */}
      <section className="border-t border-line py-12 dark:border-line-dark">
        <div className="mb-7 flex items-center gap-3">
          <h2 className="font-serif text-[2.2rem] leading-none tracking-tight">QC Pictures</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold tabular-nums dark:bg-white/[0.08]">
            <CameraIcon width={12} height={12} /> {item.qcImages.length} warehouse photos
          </span>
        </div>
        {item.qcImages.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {item.qcImages.map((src, i) => (
              <button
                key={src + i}
                type="button"
                onClick={() => setLightbox(i)}
                className="group relative aspect-square overflow-hidden rounded-xl bg-studio dark:bg-studio-dark"
                aria-label={`Open QC photo ${i + 1}`}
              >
                <SmartImage src={src} alt={`QC photo ${i + 1}`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
                  #{String(i + 1).padStart(2, '0')}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-[13.5px] text-black/50 dark:border-line-dark dark:text-white/50">
            No verified QC photos yet. Request warehouse photos from {agent.name} after your order arrives.
          </div>
        )}
      </section>

      {/* Related (hidden until there is something else to show) */}
      {related.length > 0 && (
        <section className="border-t border-line py-12 dark:border-line-dark">
          <h2 className="mb-8 font-serif text-[2.2rem] leading-none tracking-tight">
            You may also <em className="italic">like</em>
          </h2>
          <ProductGrid items={related} onOpen={onOpen} />
        </section>
      )}

      {/* Mobile: price + Buy stay within thumb reach, above the tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line/80 bg-paper/95 px-4 py-2.5 backdrop-blur-xl dark:border-line-dark/80 dark:bg-ink/95 md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11.5px] text-black/50 dark:text-white/50">{item.title}</p>
            <p className="text-[16px] font-semibold tabular-nums leading-tight">{price(item.priceCny)}</p>
          </div>
          <a
            href={buyUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="ml-auto flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold text-white"
            style={{ backgroundColor: agent.color }}
          >
            Buy on {agent.name} <ArrowUpRight width={15} height={15} />
          </a>
        </div>
      </div>
      <div className="h-16 md:hidden" aria-hidden />

      <Lightbox images={item.qcImages} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} title={item.title} />
    </div>
  );
}
