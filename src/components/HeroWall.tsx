import { buildAgentUrl, parseSourceLink } from '../config/agents';
import { useApp } from '../context/AppContext';
import { itemPath } from '../lib/router';
import type { Item } from '../types';
import { ArrowUpRight, LinkIcon, SearchIcon } from './Icons';
import { SmartImage } from './SmartImage';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  items: Item[];
  onOpen: (item: Item) => void;
}

/** Compact card used only inside the moving wall. */
function WallCard({ item, onOpen }: { item: Item; onOpen: (i: Item) => void }) {
  const { agent, price } = useApp();
  return (
    <div className="rounded-2xl border border-line bg-white p-2.5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.35)] dark:border-line-dark dark:bg-white/[0.03]">
      <a
        href={itemPath(item.slug)}
        onClick={(e) => {
          e.preventDefault();
          onOpen(item);
        }}
        className="relative block aspect-square overflow-hidden rounded-xl bg-studio dark:bg-studio-dark"
      >
        <SmartImage src={item.variants[0]?.image ?? item.images[0]} alt={item.title} className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
        {item.bestSeller && (
          <span className="absolute left-2 top-2 rounded-full bg-paper/90 px-2 py-[3px] text-[9px] font-semibold uppercase tracking-label text-ink backdrop-blur">
            Best seller
          </span>
        )}
      </a>
      <div className="px-1 pb-1 pt-2.5">
        <p className="truncate text-[12.5px] font-medium">{item.title}</p>
        <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-black/60 dark:text-white/60">{price(item.priceCny)}</p>
        <a
          href={buildAgentUrl(item.sourceUrl, agent.id)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="mt-2 flex h-8 items-center justify-center gap-1 rounded-full text-[11.5px] font-semibold text-white"
          style={{ backgroundColor: agent.color }}
        >
          Buy on {agent.name} <ArrowUpRight width={13} height={13} />
        </a>
      </div>
    </div>
  );
}

function WallColumn({ items, onOpen, reverse, duration }: { items: Item[]; onOpen: (i: Item) => void; reverse?: boolean; duration: number }) {
  return (
    <div className="relative h-full overflow-hidden">
      <div
        className={`flex flex-col gap-4 ${reverse ? 'animate-wall-down' : 'animate-wall-up'} group-hover/wall:[animation-play-state:paused]`}
        style={{ animationDuration: `${duration}s` }}
      >
        {[...items, ...items].map((it, i) => (
          <WallCard key={it.id + i} item={it} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

/**
 * Hybrid hero: finds-style split layout (big statement left, moving wall of buyable cards right)
 * rendered in MakoArchive's editorial palette and type.
 */
export function HeroWall({ query, onQuery, items, onOpen }: Props) {
  const { openConverter, agent } = useApp();
  const cols: Item[][] = [[], [], []];
  items.forEach((it, i) => cols[i % 3].push(it));

  return (
    <section className="relative overflow-hidden border-b border-line dark:border-line-dark">
      {/* faint studio grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.55] [mask-image:radial-gradient(ellipse_at_70%_50%,black_20%,transparent_70%)] dark:opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(14,14,16,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,14,16,0.07) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      <div className="relative mx-auto grid max-w-[1320px] items-center gap-10 px-4 sm:px-6 lg:h-[calc(100vh-60px)] lg:max-h-[820px] lg:min-h-[640px] lg:grid-cols-[1.05fr_1fr] lg:grid-rows-[100%] lg:px-8">
        <div className="pb-6 pt-14 lg:py-0">
          <p className="mb-6 text-[11px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">
            The archive · {items.length} curated pieces · QC-checked
          </p>
          <h1 className="font-serif text-[3.3rem] leading-[0.95] tracking-tight sm:text-[4.8rem] xl:text-[5.4rem]">
            The best version,{' '}
            <span className="relative inline-block -rotate-1 rounded-md bg-ink px-3 pb-1 text-paper dark:bg-paper dark:text-ink">
              <em className="italic">checked</em>
            </span>{' '}
            before you buy.
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-black/55 dark:text-white/55">
            Batch notes, warehouse QC photos and one-tap links to {agent.name}. Skip the spreadsheet, buy straight from the card.
          </p>

          <div className="mt-8 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="h-12 rounded-full bg-ink px-6 text-[14px] font-semibold text-paper transition hover:opacity-90 dark:bg-paper dark:text-ink"
            >
              Browse the archive
            </button>
            <button
              type="button"
              onClick={() => openConverter()}
              className="flex h-12 items-center gap-2 rounded-full border border-ink/80 px-6 text-[14px] font-medium transition hover:bg-ink hover:text-paper dark:border-paper/70 dark:hover:bg-paper dark:hover:text-ink"
            >
              <LinkIcon width={15} height={15} /> Paste a link
            </button>
          </div>

          <form
            className="mt-6 flex max-w-md items-center gap-2 border-b border-black/20 pb-2 transition focus-within:border-ink dark:border-white/20 dark:focus-within:border-paper"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (parseSourceLink(query)) {
                openConverter(query);
                onQuery('');
              }
              document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <SearchIcon className="shrink-0 text-black/40 dark:text-white/40" />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search sneakers, jackets, watches…"
              aria-label="Search the catalogue"
              className="h-9 min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-black/35 dark:placeholder:text-white/35"
            />
          </form>
        </div>

        {/* Moving wall (desktop) */}
        <div className="group/wall relative hidden h-full grid-cols-3 gap-4 [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)] lg:grid">
          <WallColumn items={cols[0]} onOpen={onOpen} duration={46} />
          <WallColumn items={cols[1]} onOpen={onOpen} duration={54} reverse />
          <WallColumn items={cols[2]} onOpen={onOpen} duration={42} />
        </div>
      </div>
    </section>
  );
}
