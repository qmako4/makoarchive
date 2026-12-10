import { AGENT_ORDER, AGENTS } from '../config/agents';
import { CURRENCIES, CURRENCY_ORDER } from '../config/currencies';
import { useApp } from '../context/AppContext';
import { useLockBody } from '../lib/useLockBody';
import { BagIcon, CloseIcon, LinkIcon, MoonIcon, SunIcon } from './Icons';
import { Logo } from './Logo';

interface Props {
  onNavigate: (path: string) => void;
}

const chip = (on: boolean) =>
  `h-9 rounded-full border px-3.5 text-[12.5px] font-medium transition ${
    on ? 'border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink' : 'border-line hover:border-black/30 dark:border-line-dark dark:hover:border-white/30'
  }`;

export function MenuSheet({ onNavigate }: Props) {
  const { menuOpen, setMenuOpen, agent, setAgent, currency, setCurrency, theme, toggleTheme, haulCount, setHaulOpen, openConverter } = useApp();
  useLockBody(menuOpen);
  if (!menuOpen) return null;

  const close = () => setMenuOpen(false);
  const go = (path: string) => {
    close();
    onNavigate(path);
  };
  const row = 'flex w-full items-center justify-between border-b border-line py-4 text-left font-serif text-[1.7rem] leading-none tracking-tight dark:border-line-dark';

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Close menu" onClick={close} className="absolute inset-0 animate-fade-in bg-black/30 backdrop-blur-[2px]" />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-sm animate-slide-in flex-col overflow-y-auto bg-paper px-6 pb-10 pt-4 dark:bg-ink">
        <div className="flex h-12 items-center justify-between">
          <Logo onClick={() => go('/')} />
          <button type="button" onClick={close} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08]" aria-label="Close menu">
            <CloseIcon width={20} height={20} />
          </button>
        </div>

        <nav className="mt-6" aria-label="Menu">
          <button type="button" className={row} onClick={() => go('/')}>Home</button>
          <button type="button" className={row} onClick={() => go('/catalog')}>Catalog</button>
          <button type="button" className={row} onClick={() => go('/reviews')}>QC <em className="ml-2 mr-auto italic">reviews</em></button>
          <button type="button" className={row} onClick={() => go('/favorites')}>Favorites</button>
        </nav>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => (close(), openConverter())}
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-line text-[13px] font-medium dark:border-line-dark"
          >
            <LinkIcon width={15} height={15} /> Link converter
          </button>
          <button
            type="button"
            onClick={() => (close(), setHaulOpen(true))}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-paper dark:bg-paper dark:text-ink"
          >
            <BagIcon width={15} height={15} /> Haul list · {haulCount}
          </button>
        </div>

        <p className="mt-9 text-[11px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">Your agent</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {AGENT_ORDER.map((id) => (
            <button key={id} type="button" onClick={() => setAgent(id)} aria-pressed={agent.id === id} className={`${chip(agent.id === id)} flex items-center gap-2`}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: AGENTS[id].color }} />
              {AGENTS[id].name}
            </button>
          ))}
        </div>

        <p className="mt-7 text-[11px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">Currency</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CURRENCY_ORDER.map((code) => (
            <button key={code} type="button" onClick={() => setCurrency(code)} aria-pressed={currency.code === code} className={chip(currency.code === code)}>
              {CURRENCIES[code].symbol} {code}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="mt-8 flex h-11 w-fit items-center gap-2 rounded-full border border-line px-4 text-[13px] font-medium dark:border-line-dark"
        >
          {theme === 'dark' ? <SunIcon width={16} height={16} /> : <MoonIcon width={16} height={16} />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
      </aside>
    </div>
  );
}
