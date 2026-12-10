import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AGENT_ORDER, AGENTS } from '../config/agents';
import { CURRENCIES, CURRENCY_ORDER } from '../config/currencies';
import { useApp } from '../context/AppContext';
import { useClickOutside } from '../lib/useClickOutside';
import { CheckIcon, ChevronDown } from './Icons';

function Dropdown({
  trigger,
  children,
  label,
}: {
  trigger: (open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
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
          className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[210px] animate-rise overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-xl shadow-black/5 dark:border-line-dark dark:bg-[#151518]"
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

const pill =
  'flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-medium transition hover:border-black/25 dark:border-line-dark dark:bg-white/[0.03] dark:hover:border-white/25';
const option =
  'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]';

export function CurrencyPicker() {
  const { currency, setCurrency } = useApp();
  return (
    <Dropdown
      label="Currency"
      trigger={(open) => (
        <span className={pill}>
          {currency.symbol} <span className="text-black/35 dark:text-white/35">·</span> {currency.code}
          <ChevronDown width={14} height={14} className={`transition ${open ? 'rotate-180' : ''}`} />
        </span>
      )}
    >
      {(close) =>
        CURRENCY_ORDER.map((code) => {
          const c = CURRENCIES[code];
          const active = code === currency.code;
          return (
            <button key={code} role="option" aria-selected={active} onClick={() => (setCurrency(code), close())} className={option}>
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
  );
}

export function AgentPicker() {
  const { agent, setAgent } = useApp();
  return (
    <Dropdown
      label="Shopping agent"
      trigger={(open) => (
        <span
          className="flex h-9 items-center gap-2 rounded-full pl-2 pr-3 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110"
          style={{ backgroundColor: agent.color }}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">{agent.name[0]}</span>
          {agent.name}
          <ChevronDown width={14} height={14} className={`transition ${open ? 'rotate-180' : ''}`} />
        </span>
      )}
    >
      {(close) => (
        <>
          <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-label text-black/40 dark:text-white/40">Shop with</p>
          {AGENT_ORDER.map((id) => {
            const a = AGENTS[id];
            const active = id === agent.id;
            return (
              <button key={id} role="option" aria-selected={active} onClick={() => (setAgent(id), close())} className={option}>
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
  );
}
