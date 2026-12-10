import { useCallback, useRef, useState } from 'react';
import { AGENT_ORDER, AGENTS } from '../config/agents';
import { CURRENCIES, CURRENCY_ORDER } from '../config/currencies';
import { useApp } from '../context/AppContext';
import { useClickOutside } from '../lib/useClickOutside';
import { BagIcon, CheckIcon, ChevronDown, MoonIcon, SunIcon } from './Icons';
import { Logo } from './Logo';

interface Props {
  onHome: () => void;
  activeView: 'catalog' | 'item';
}

function Dropdown({
  trigger,
  children,
  align = 'right',
  label,
}: {
  trigger: (open: boolean) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'left' | 'right';
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)}>
        {trigger(open)}
      </button>
      {open && (
        <div
          role="listbox"
          className={`absolute top-[calc(100%+8px)] z-50 min-w-[210px] animate-rise overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-xl shadow-black/5 dark:border-line-dark dark:bg-[#151518] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

const pill =
  'flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-medium transition hover:border-black/25 dark:border-line-dark dark:bg-white/[0.03] dark:hover:border-white/25';

export function Navbar({ onHome, activeView }: Props) {
  const { agent, setAgent, currency, setCurrency, theme, toggleTheme, haulCount, setHaulOpen, openConverter } = useApp();

  const link = (active: boolean) =>
    `text-[13.5px] transition ${active ? 'text-ink dark:text-paper font-medium' : 'text-black/55 hover:text-ink dark:text-white/55 dark:hover:text-paper'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-xl dark:border-line-dark/80 dark:bg-ink/85">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo onClick={onHome} />
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            <a
              href="/"
              className={link(activeView === 'catalog')}
              onClick={(e) => {
                e.preventDefault();
                onHome();
              }}
            >
              Catalog
            </a>
            <button type="button" className={link(false)} onClick={() => openConverter()}>
              Link Converter
            </button>
            <button type="button" className={link(false)} onClick={() => setHaulOpen(true)}>
              Haul List
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Dropdown
            label="Currency"
            trigger={(open) => (
              <span className={pill}>
                <span>{currency.symbol}</span>
                <span className="hidden text-black/35 dark:text-white/35 sm:inline">·</span>
                <span className="hidden sm:inline">{currency.code}</span>
                <ChevronDown width={14} height={14} className={`transition ${open ? 'rotate-180' : ''}`} />
              </span>
            )}
          >
            {(close) =>
              CURRENCY_ORDER.map((code) => {
                const c = CURRENCIES[code];
                const active = code === currency.code;
                return (
                  <button
                    key={code}
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setCurrency(code);
                      close();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                  >
                    <span>
                      <span className="mr-2 inline-block w-3 font-medium">{c.symbol}</span>
                      {c.code} <span className="text-black/45 dark:text-white/45">· {c.label}</span>
                    </span>
                    {active && <CheckIcon width={14} height={14} />}
                  </button>
                );
              })
            }
          </Dropdown>

          <button
            type="button"
            onClick={toggleTheme}
            className={`${pill} w-9 justify-center px-0`}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <SunIcon width={16} height={16} /> : <MoonIcon width={16} height={16} />}
          </button>

          <Dropdown
            label="Shopping agent"
            trigger={(open) => (
              <span
                className="flex h-9 items-center gap-2 rounded-full pl-2 pr-3 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110"
                style={{ backgroundColor: agent.color }}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
                  {agent.name[0]}
                </span>
                <span className="hidden sm:inline">{agent.name}</span>
                <ChevronDown width={14} height={14} className={`transition ${open ? 'rotate-180' : ''}`} />
              </span>
            )}
          >
            {(close) => (
              <>
                <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-label text-black/40 dark:text-white/40">
                  Shop with
                </p>
                {AGENT_ORDER.map((id) => {
                  const a = AGENTS[id];
                  const active = id === agent.id;
                  return (
                    <button
                      key={id}
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setAgent(id);
                        close();
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                        {a.name}
                      </span>
                      {active && <CheckIcon width={14} height={14} />}
                    </button>
                  );
                })}
              </>
            )}
          </Dropdown>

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
      </div>
    </header>
  );
}
