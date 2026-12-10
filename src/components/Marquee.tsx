import type { ReactNode } from 'react';

/** Full-bleed scrolling band (pattern borrowed from finds-style catalogues, restyled in Mako's ink + serif). */
export function Marquee({ items, tone = 'ink' }: { items: ReactNode[]; tone?: 'ink' | 'paper' }) {
  const row = (
    <div className="flex shrink-0 items-center gap-10 pr-10" aria-hidden>
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-10 whitespace-nowrap">
          <span className="font-serif text-[2.1rem] leading-none tracking-tight sm:text-[2.6rem]">{it}</span>
          <span className="text-[18px] opacity-60">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <div
      className={`relative overflow-hidden py-5 ${
        tone === 'ink'
          ? 'bg-ink text-paper dark:bg-paper dark:text-ink'
          : 'border-y border-line text-ink dark:border-line-dark dark:text-paper'
      }`}
    >
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {row}
        {row}
        {row}
        {row}
      </div>
    </div>
  );
}
