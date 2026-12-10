import { useApp } from '../context/AppContext';
import { CATEGORIES, ITEMS } from '../data/items';
import { itemPath } from '../lib/router';
import type { Item } from '../types';
import { TierBadge } from './Badges';
import { ArrowRight, CameraIcon } from './Icons';
import { SmartImage } from './SmartImage';

/** QC review feed: every item that has warehouse photos, newest first, photos scroll sideways. */
export function ReviewsView({ onOpen }: { onOpen: (item: Item) => void }) {
  const { price } = useApp();
  const withQc = [...ITEMS].reverse().filter((i) => i.qcImages.length > 0);
  const photos = withQc.reduce((n, i) => n + i.qcImages.length, 0);

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
      <div className="py-10 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-black/45 dark:text-white/45">
          {photos} warehouse photos · {withQc.length} pieces
        </p>
        <h1 className="mt-3 font-serif text-[2.6rem] leading-none tracking-tight sm:text-[3.4rem]">
          QC <em className="italic">reviews</em>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] text-black/55 dark:text-white/55">Real photos from real orders, before you spend a thing.</p>
      </div>

      {withQc.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center dark:border-line-dark">
          <p className="font-serif text-3xl">QC photos are on the way</p>
          <p className="mt-2 text-[13.5px] text-black/55 dark:text-white/55">Warehouse photos appear here as pieces are added.</p>
        </div>
      )}
      <div className="space-y-4">
        {withQc.map((item) => (
          <article key={item.id} className="rounded-2xl border border-line bg-white/70 p-4 dark:border-line-dark dark:bg-white/[0.02] sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <a
                href={itemPath(item.slug)}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(item);
                }}
                className="min-w-0"
              >
                <h2 className="truncate text-[15px] font-medium">{item.title}</h2>
                <p className="mt-0.5 text-[12.5px] text-black/50 dark:text-white/50">
                  {CATEGORIES.find((c) => c.id === item.category)?.label} · {price(item.priceCny)}
                </p>
              </a>
              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden items-center gap-1 rounded-full bg-qc px-2 py-1 text-[10px] font-semibold text-white sm:inline-flex">
                  <CameraIcon width={12} height={12} /> {item.qcImages.length}
                </span>
                <TierBadge tier={item.tier} />
              </div>
            </div>
            <div className="no-scrollbar -mx-4 mt-4 flex gap-2.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
              {item.qcImages.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => onOpen(item)}
                  className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-studio dark:bg-studio-dark sm:h-36 sm:w-36"
                  aria-label={`${item.title} QC photo ${i + 1}`}
                >
                  <SmartImage src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line text-[12px] font-medium dark:border-line-dark sm:h-36 sm:w-36"
              >
                Open item <ArrowRight width={14} height={14} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
