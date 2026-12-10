import { useApp } from '../context/AppContext';
import { parseSourceLink } from '../config/agents';
import { LinkIcon, SearchIcon } from './Icons';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  itemCount: number;
}

export function HeroSearch({ query, onQuery, itemCount }: Props) {
  const { openConverter, agent } = useApp();

  return (
    <section className="mx-auto max-w-3xl px-4 pb-6 pt-12 text-center sm:pt-16">
      <p className="mb-5 text-[11px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">
        The archive · {itemCount} curated pieces · QC-checked
      </p>
      <h1 className="font-serif text-[2.9rem] leading-[1.02] tracking-tight sm:text-[4.4rem]">
        Find the best version <em className="italic">faster</em>
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-black/55 dark:text-white/55">
        Batch notes, warehouse QC photos and one-tap links to {agent.name} — so you can stop scrolling spreadsheets and
        start buying.
      </p>

      <form
        className="mx-auto mt-9 flex max-w-xl items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-5 shadow-[0_1px_0_rgba(0,0,0,0.02),0_12px_32px_-16px_rgba(0,0,0,0.15)] transition focus-within:border-black/30 dark:border-line-dark dark:bg-white/[0.04] dark:focus-within:border-white/30"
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
          className="h-10 min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-black/35 dark:placeholder:text-white/35"
        />
        <button
          type="button"
          onClick={() => openConverter()}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-paper transition hover:opacity-90 dark:bg-paper dark:text-ink"
        >
          <LinkIcon width={15} height={15} />
          Paste Link
        </button>
      </form>
    </section>
  );
}
