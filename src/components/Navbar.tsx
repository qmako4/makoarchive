import { parseSourceLink } from '../config/agents';
import { useApp } from '../context/AppContext';
import type { RouteName } from '../lib/router';
import { AgentPicker, CurrencyPicker } from './Preferences';
import { BagIcon, CameraIcon, MenuIcon, SearchIcon, UserIcon } from './Icons';
import { Logo, Monogram } from './Logo';

interface Props {
  onHome: () => void;
  activeView: RouteName;
  query: string;
  onQuery: (q: string) => void;
  onSearch: () => void;
}

const iconBtn =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-black/[0.05] dark:hover:bg-white/[0.08]';

export function Navbar({ onHome, query, onQuery, onSearch }: Props) {
  const { haulCount, setHaulOpen, openConverter, setMenuOpen } = useApp();

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-xl dark:border-line-dark/80 dark:bg-ink/90">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-2.5 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onHome();
          }}
          className="shrink-0 md:hidden"
          aria-label="MakoArchive home"
        >
          <Monogram size={34} />
        </a>
        <div className="hidden shrink-0 md:block">
          <Logo onClick={onHome} />
        </div>

        {/* Pill search */}
        <form
          role="search"
          className="mx-auto flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-line bg-white pl-4 pr-1.5 transition focus-within:border-black/30 dark:border-line-dark dark:bg-white/[0.04] dark:focus-within:border-white/30 md:max-w-xl"
          onSubmit={(e) => {
            e.preventDefault();
            if (parseSourceLink(query)) {
              openConverter(query);
              onQuery('');
              return;
            }
            onSearch();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <SearchIcon className="shrink-0 text-black/45 dark:text-white/45" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search sneakers, bags, watches…"
            aria-label="Search the archive"
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-black/40 dark:placeholder:text-white/40"
          />
          <button
            type="button"
            onClick={() => openConverter()}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-black/50 transition hover:bg-black/[0.05] hover:text-ink dark:text-white/50 dark:hover:bg-white/[0.08] dark:hover:text-paper"
            aria-label="Paste a product link"
            title="Paste a Taobao, Weidian or 1688 link"
          >
            <CameraIcon width={17} height={17} />
          </button>
        </form>

        {/* Desktop extras */}
        <div className="hidden items-center gap-2 lg:flex">
          <CurrencyPicker />
          <AgentPicker />
          <button
            type="button"
            onClick={() => setHaulOpen(true)}
            className="relative flex h-9 items-center gap-2 rounded-full bg-ink px-3.5 text-[13px] font-medium text-paper transition hover:opacity-90 dark:bg-paper dark:text-ink"
            aria-label={`Open haul list, ${haulCount} items`}
          >
            <BagIcon width={16} height={16} />
            <span className="tabular-nums">{haulCount}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className={`${iconBtn} bg-black/[0.05] dark:bg-white/[0.08] lg:hidden`}
          aria-label="Your agent and currency"
        >
          <UserIcon width={19} height={19} />
        </button>
        <button type="button" onClick={() => setMenuOpen(true)} className={iconBtn} aria-label="Open menu">
          <MenuIcon width={22} height={22} />
        </button>
      </div>
    </header>
  );
}
