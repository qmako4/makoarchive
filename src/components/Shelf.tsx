import type { ReactNode } from 'react';
import type { Item } from '../types';
import { ArrowRight } from './Icons';
import { ProductCard } from './ProductCard';

interface Props {
  icon: ReactNode;
  eyebrow: string;
  title: ReactNode;
  items: Item[];
  onOpen: (item: Item) => void;
  onViewAll?: () => void;
  aside?: ReactNode;
}

/** Horizontally scrolling shelf: eyebrow with rule, serif title, "View all", snap-scrolling cards. */
export function Shelf({ icon, eyebrow, title, items, onOpen, onViewAll, aside }: Props) {
  return (
    <section className="pt-8">
      <div className="flex items-center gap-3 text-black/50 dark:text-white/50">
        <span className="shrink-0">{icon}</span>
        <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.28em]">{eyebrow}</p>
        <span className="h-px flex-1 bg-line dark:bg-line-dark" />
        {aside}
      </div>
      <div className="mb-5 mt-3 flex items-end justify-between gap-4">
        <h2 className="font-serif text-[2.1rem] leading-none tracking-tight sm:text-[2.5rem]">{title}</h2>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="flex shrink-0 items-center gap-1.5 pb-1 text-[13.5px] text-black/60 transition hover:text-ink dark:text-white/60 dark:hover:text-paper"
          >
            View all <ArrowRight width={15} height={15} />
          </button>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {items.map((it) => (
          <div key={it.id} className="w-[46%] shrink-0 snap-start sm:w-[230px] lg:w-[calc((100%-4*1.25rem)/5)]">
            <ProductCard item={it} onOpen={onOpen} />
          </div>
        ))}
      </div>
    </section>
  );
}
