import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { itemPath } from '../lib/router';
import type { Item } from '../types';
import { QcCornerBadge, TierBadge } from './Badges';
import { HeartIcon } from './Icons';
import { SmartImage } from './SmartImage';

const MAX_SWATCHES = 4;

export function ProductCard({ item, onOpen }: { item: Item; onOpen: (item: Item) => void }) {
  const { price, isFavorite, toggleFavorite } = useApp();
  const fav = isFavorite(item.id);
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = item.variants[hovered ?? 0] ?? item.variants[0];
  const extra = item.variants.length - MAX_SWATCHES;

  return (
    <article className="group relative">
      <button
        type="button"
        onClick={() => toggleFavorite(item.id)}
        aria-pressed={fav}
        aria-label={fav ? `Remove ${item.title} from favorites` : `Save ${item.title} to favorites`}
        className="absolute left-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-black/[0.04] transition hover:scale-105 dark:bg-ink/80 dark:ring-white/10"
      >
        <HeartIcon width={17} height={17} className={fav ? 'fill-[#E11D48] stroke-[#E11D48]' : ''} />
      </button>
      <a
        href={itemPath(item.slug)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onOpen(item);
        }}
        className="block"
        aria-label={`${item.title}, ${price(item.priceCny)}`}
      >
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.04] dark:bg-studio-dark dark:ring-0">
          <SmartImage
            src={shown?.image ?? item.images[0]}
            filter={shown?.filter}
            alt={item.title}
            className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.035] dark:mix-blend-normal"
          />
          {item.qcImages.length > 0 && <QcCornerBadge count={item.qcImages.length} />}
        </div>
      </a>

      {item.variants.length > 1 && (
        <div className="mt-2.5 flex items-center gap-1.5" onMouseLeave={() => setHovered(null)}>
          {item.variants.slice(0, MAX_SWATCHES).map((v, i) => (
            <button
              key={v.name}
              type="button"
              title={v.name}
              aria-label={`Preview ${v.name}`}
              onMouseEnter={() => setHovered(i)}
              onFocus={() => setHovered(i)}
              onClick={() => onOpen(item)}
              className={`h-7 w-7 overflow-hidden rounded-md bg-studio transition dark:bg-studio-dark ${
                (hovered ?? 0) === i ? 'ring-1 ring-ink dark:ring-paper' : 'ring-1 ring-black/[0.06] dark:ring-white/10'
              }`}
            >
              <SmartImage src={v.image} filter={v.filter} alt="" className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
            </button>
          ))}
          {extra > 0 && <span className="pl-0.5 text-[11px] font-medium text-black/45 dark:text-white/45">+{extra}</span>}
        </div>
      )}

      <a
        href={itemPath(item.slug)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onOpen(item);
        }}
        className="mt-2.5 block"
      >
        <h3 className="truncate text-[14px] font-medium leading-snug">{item.title}</h3>
        <p className="mt-0.5 truncate text-[12px] text-black/50 dark:text-white/50">{item.subCategory}</p>
        <p className="mt-2 text-[14px] font-semibold tabular-nums">{price(item.priceCny)}</p>
        <div className="mt-2">
          <TierBadge tier={item.tier} />
        </div>
      </a>
    </article>
  );
}

export function ProductGrid({ items, onOpen, cols = 5 }: { items: Item[]; onOpen: (i: Item) => void; cols?: 4 | 5 }) {
  return (
    <div
      className={`grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-5 ${
        cols === 5 ? 'lg:grid-cols-4 xl:grid-cols-5' : 'lg:grid-cols-4'
      }`}
    >
      {items.map((it) => (
        <ProductCard key={it.id} item={it} onOpen={onOpen} />
      ))}
    </div>
  );
}
