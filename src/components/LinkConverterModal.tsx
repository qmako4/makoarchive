import { useEffect, useMemo, useRef, useState } from 'react';
import { AGENT_ORDER, AGENTS, buildAgentUrl, canonicalSourceUrl, parseSourceLink } from '../config/agents';
import { useApp } from '../context/AppContext';
import { ITEMS } from '../data/items';
import { copyText } from '../lib/clipboard';
import { useLockBody } from '../lib/useLockBody';
import type { Item } from '../types';
import { ArrowUpRight, CloseIcon, CopyIcon, LinkIcon } from './Icons';

const PLATFORM_LABEL = { taobao: 'Taobao', weidian: 'Weidian', '1688': '1688' } as const;

export function LinkConverterModal({ onOpenItem }: { onOpenItem: (item: Item) => void }) {
  const { converter, closeConverter, agent, setAgent, notify } = useApp();
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useLockBody(converter.open);

  useEffect(() => {
    if (converter.open) {
      setValue(converter.initial);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [converter.open, converter.initial]);

  useEffect(() => {
    if (!converter.open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeConverter();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [converter.open, closeConverter]);

  const source = useMemo(() => parseSourceLink(value), [value]);
  const match = useMemo(() => {
    if (!source) return undefined;
    return ITEMS.find((i) => {
      const s = parseSourceLink(i.sourceUrl);
      return s?.platform === source.platform && s.id === source.id;
    });
  }, [source]);

  if (!converter.open) return null;

  const ordered = [agent.id, ...AGENT_ORDER.filter((a) => a !== agent.id)];

  return (
    <div className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto bg-black/35 p-4 pt-[8vh] backdrop-blur-[3px] animate-fade-in" onClick={closeConverter}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Link converter"
        className="w-full max-w-xl animate-rise rounded-3xl border border-line bg-paper p-6 shadow-2xl dark:border-line-dark dark:bg-[#121214] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">Link converter</p>
            <h2 className="mt-1 font-serif text-[2rem] leading-none">
              Paste any link, <em className="italic">shop anywhere</em>
            </h2>
          </div>
          <button type="button" onClick={closeConverter} className="-mr-2 -mt-1 rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10" aria-label="Close">
            <CloseIcon width={20} height={20} />
          </button>
        </div>
        <p className="mt-3 text-[13px] text-black/55 dark:text-white/55">
          Taobao, Weidian, 1688 or an existing agent link — we&rsquo;ll rewrite it for every agent.
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3 focus-within:border-black/30 dark:border-line-dark dark:bg-white/[0.03] dark:focus-within:border-white/30">
          <LinkIcon className="mt-0.5 shrink-0 text-black/40 dark:text-white/40" />
          <textarea
            ref={inputRef}
            rows={2}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://weidian.com/item.html?itemID=…"
            className="min-w-0 flex-1 resize-none bg-transparent text-[13.5px] outline-none placeholder:text-black/35 dark:placeholder:text-white/35"
            aria-label="Product link"
          />
        </div>

        {value.trim() && !source && (
          <p className="mt-3 text-[12.5px] text-rose-600">Couldn&rsquo;t find a Taobao, Weidian or 1688 item in that link.</p>
        )}

        {source && (
          <div className="mt-5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-black/55 dark:text-white/55">
              <span>
                Detected <span className="font-semibold text-ink dark:text-paper">{PLATFORM_LABEL[source.platform]}</span> item{' '}
                <span className="font-mono">{source.id}</span>
              </span>
              <a href={canonicalSourceUrl(source)} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                View original
              </a>
            </div>

            {match && (
              <button
                type="button"
                onClick={() => {
                  closeConverter();
                  onOpenItem(match);
                }}
                className="mt-3 w-full rounded-xl bg-qc/10 px-4 py-2.5 text-left text-[12.5px] text-qc dark:bg-emerald-400/10 dark:text-emerald-300"
              >
                In the archive: <span className="font-semibold">{match.title}</span> — view QC photos &rarr;
              </button>
            )}

            <ul className="mt-4 space-y-2">
              {ordered.map((id) => {
                const a = AGENTS[id];
                const url = buildAgentUrl(value, id);
                const active = id === agent.id;
                return (
                  <li
                    key={id}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${
                      active ? 'border-black/25 dark:border-white/25' : 'border-line dark:border-line-dark'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setAgent(id)}
                      className="flex w-28 shrink-0 items-center gap-2 text-left text-[13px] font-medium"
                      title={`Make ${a.name} your default agent`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                      {a.name}
                    </button>
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-black/45 dark:text-white/45">{url}</span>
                    <button
                      type="button"
                      onClick={async () => notify((await copyText(url)) ? `${a.name} link copied` : 'Could not copy')}
                      className="rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10"
                      aria-label={`Copy ${a.name} link`}
                    >
                      <CopyIcon width={15} height={15} />
                    </button>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white"
                      style={{ backgroundColor: a.color }}
                    >
                      Open <ArrowUpRight width={13} height={13} />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
