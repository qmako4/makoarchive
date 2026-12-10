import { useState } from 'react';
import { buildAgentUrl } from '../config/agents';
import { useApp } from '../context/AppContext';
import { itemPath } from '../lib/router';
import type { Item } from '../types';
import { QcCornerBadge, TierBadge } from './Badges';
import { ArrowUpRight, CameraIcon } from './Icons';
import { SmartImage } from './SmartImage';

const MAX_SWATCHES = 4;

export function ProductCard({ item, onOpen }: { item: Item; onOpen: (item: Item) => void }) {
  const { price, agent } = useApp();
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = item.variants[hovered ?? 0] ?? item.variants[0];
  const extra = item.variants.length - MAX_SWATCHES;

  return (
    <article className="group">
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
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-studio dark:bg-studio-dark">
          <SmartImage
            src={shown?.image ?? item.images[0]}
            filter={shown?.filter}
            alt={item.title}
            className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.035] dark:mix-blend-normal"
          />
          {item.qcImages.length > 0 && <QcCornerBadge count={item.qcImages.length} />}
          {item.bestSeller && (
            <span className="absolute left-2.5 top-2.5 rounded-full bg-paper/90 px-2 py-1 text-[9.5px] font-semibold uppercase tracking-label text-ink backdrop-blur dark:bg-ink/80 dark:text-paper">
              Best seller
            </span>
          )}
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
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[14px] font-semibold tabular-nums">{price(item.priceCny)}</span>
          <TierBadge tier={item.tier} />
        </div>
      </a>

      {/* Hybrid: buy straight from the grid, finds-style, with QC one tap away */}
      <div className="mt-3 flex gap-1.5">
        <a
          href={buildAgentUrl(item.sourceUrl, agent.id)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-3 text-[12px] font-semibold text-white transition hover:brightness-110"
          style={{ backgroundColor: agent.color }}
        >
          <span className="truncate">Buy on {agent.name}</span>
          <ArrowUpRight width={13} height={13} className="shrink-0" />
        </a>
        <button
          type="button"
          onClick={() => {
            onOpen(item);
            window.setTimeout(() => document.getElementById('qc-pictures')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
          }}
          disabled={item.qcImages.length === 0}
          title={item.qcImages.length ? `${item.qcImages.length} QC photos` : 'No QC photos yet'}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-line px-3 text-[12px] font-semibold transition hover:border-ink disabled:opacity-35 disabled:hover:border-line dark:border-line-dark dark:hover:border-paper"
        >
          <CameraIcon width={13} height={13} /> QC
        </button>
      </div>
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
