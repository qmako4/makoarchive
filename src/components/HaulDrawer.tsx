import { buildAgentUrl } from '../config/agents';
import { estimateShippingCny, SHIPPING } from '../config/currencies';
import { useApp } from '../context/AppContext';
import { getItemById } from '../data/items';
import { copyText } from '../lib/clipboard';
import { itemPath } from '../lib/router';
import { useLockBody } from '../lib/useLockBody';
import type { Item } from '../types';
import { BagIcon, CloseIcon, CopyIcon, MinusIcon, PlusIcon, ScaleIcon, TrashIcon } from './Icons';
import { SmartImage } from './SmartImage';
import { useEffect } from 'react';

export function HaulDrawer({ onOpenItem }: { onOpenItem: (item: Item) => void }) {
  const { haul, haulOpen, setHaulOpen, price, agent, updateQty, removeFromHaul, clearHaul, notify } = useApp();
  useLockBody(haulOpen);

  useEffect(() => {
    if (!haulOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHaulOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [haulOpen, setHaulOpen]);

  const lines = haul
    .map((e) => ({ entry: e, item: getItemById(e.itemId) }))
    .filter((l): l is { entry: typeof l.entry; item: Item } => Boolean(l.item));

  const subtotalCny = lines.reduce((s, l) => s + l.item.priceCny * l.entry.qty, 0);
  const grams = lines.reduce((s, l) => s + l.item.weightGrams * l.entry.qty, 0);
  const shippingCny = estimateShippingCny(grams);
  const totalCny = subtotalCny + shippingCny;
  const kg = (g: number) => `${(g / 1000).toFixed(2)} kg`;

  const copyList = async () => {
    const out = [
      `MakoArchive Haul — via ${agent.name}`,
      '',
      ...lines.map(
        (l, i) =>
          `${i + 1}. ${l.item.title} — ${l.entry.variant} / ${l.entry.size} ×${l.entry.qty} — ${price(
            l.item.priceCny * l.entry.qty,
          )}\n   ${buildAgentUrl(l.item.sourceUrl, agent.id)}`,
      ),
      '',
      `Items: ${price(subtotalCny)}`,
      `Est. shipping (${kg(grams + SHIPPING.packagingGrams)}): ${price(shippingCny)}`,
      `Estimated total: ${price(totalCny)}`,
    ].join('\n');
    const ok = await copyText(out);
    notify(ok ? 'Haul list copied' : 'Could not copy haul list');
  };

  return (
    <div className={`fixed inset-0 z-[60] ${haulOpen ? '' : 'pointer-events-none'}`} aria-hidden={!haulOpen}>
      <div
        className={`absolute inset-0 bg-black/30 backdrop-blur-[2px] transition-opacity duration-300 ${haulOpen ? 'opacity-100' : 'opacity-0'}`}
        onClick={() => setHaulOpen(false)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Haul estimator"
        className={`absolute right-0 top-0 flex h-full w-full max-w-[440px] flex-col border-l border-line bg-paper shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-line-dark dark:bg-ink ${
          haulOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5 dark:border-line-dark">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">Haul estimator</p>
            <h2 className="font-serif text-[1.9rem] leading-none">
              Your <em className="italic">haul</em>
            </h2>
          </div>
          <button type="button" onClick={() => setHaulOpen(false)} className="rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10" aria-label="Close haul">
            <CloseIcon width={20} height={20} />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-studio dark:bg-studio-dark">
              <BagIcon width={22} height={22} />
            </span>
            <p className="mt-4 font-serif text-2xl">Nothing here yet</p>
            <p className="mt-1.5 text-[13px] text-black/50 dark:text-white/50">
              Add items from a product page to estimate weight and shipping before you order.
            </p>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6 dark:divide-line-dark">
              {lines.map(({ entry, item }) => {
                const v = item.variants.find((x) => x.name === entry.variant) ?? item.variants[0];
                return (
                  <li key={entry.key} className="flex gap-4 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        setHaulOpen(false);
                        onOpenItem(item);
                      }}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-studio dark:bg-studio-dark"
                      aria-label={`Open ${item.title}`}
                    >
                      <SmartImage src={v?.image ?? item.images[0]} filter={v?.filter} alt="" className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={itemPath(item.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            setHaulOpen(false);
                            onOpenItem(item);
                          }}
                          className="truncate text-[13.5px] font-medium hover:underline"
                        >
                          {item.title}
                        </a>
                        <span className="text-[13.5px] font-semibold tabular-nums">{price(item.priceCny * entry.qty)}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-black/50 dark:text-white/50">
                        {entry.variant} · {entry.size} · {item.weightGrams * entry.qty} g
                      </p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="flex items-center rounded-full border border-line dark:border-line-dark">
                          <button type="button" onClick={() => updateQty(entry.key, entry.qty - 1)} className="p-1.5" aria-label="Decrease quantity">
                            <MinusIcon width={13} height={13} />
                          </button>
                          <span className="w-6 text-center text-[12.5px] tabular-nums">{entry.qty}</span>
                          <button type="button" onClick={() => updateQty(entry.key, entry.qty + 1)} className="p-1.5" aria-label="Increase quantity">
                            <PlusIcon width={13} height={13} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromHaul(entry.key)}
                          className="p-1.5 text-black/40 hover:text-rose-600 dark:text-white/40"
                          aria-label={`Remove ${item.title}`}
                        >
                          <TrashIcon width={15} height={15} />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-line px-6 py-5 dark:border-line-dark">
              <dl className="space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-black/55 dark:text-white/55">
                    <ScaleIcon width={14} height={14} /> Parcel weight
                  </dt>
                  <dd className="tabular-nums">
                    {kg(grams + SHIPPING.packagingGrams)}
                    <span className="ml-1 text-black/40 dark:text-white/40">(incl. {SHIPPING.packagingGrams} g packing)</span>
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-black/55 dark:text-white/55">Items subtotal</dt>
                  <dd className="tabular-nums">{price(subtotalCny)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-black/55 dark:text-white/55">Est. international shipping</dt>
                  <dd className="tabular-nums">{price(shippingCny)}</dd>
                </div>
                <div className="flex items-baseline justify-between border-t border-line pt-3 dark:border-line-dark">
                  <dt className="font-serif text-xl">Estimated total</dt>
                  <dd className="text-lg font-semibold tabular-nums">{price(totalCny)}</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={copyList}
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-paper transition hover:opacity-90 dark:bg-paper dark:text-ink"
              >
                <CopyIcon width={16} height={16} /> Copy Formatted Haul List
              </button>
              <div className="mt-3 flex items-center justify-between text-[11.5px] text-black/45 dark:text-white/45">
                <span>Shipping is an estimate — real rates vary by line.</span>
                <button type="button" onClick={clearHaul} className="underline-offset-2 hover:underline">
                  Clear all
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
