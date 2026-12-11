import { useMemo } from 'react';
import { CATEGORIES, ITEMS } from '../data/items';
import type { CategoryId } from '../types';
import { GridIcon } from './Icons';
import { SmartImage } from './SmartImage';

interface Props {
  active: CategoryId | 'all';
  onChange: (c: CategoryId | 'all') => void;
}

/** Only categories that have products, each shown with its newest product photo. */
function useShownCategories() {
  return useMemo(
    () =>
      CATEGORIES.flatMap((c) => {
        const newest = [...ITEMS].reverse().find((i) => i.category === c.id);
        return newest ? [{ ...c, image: newest.images[0] ?? c.image }] : [];
      }),
    [],
  );
}

export function CategoryStrip({ active, onChange }: Props) {
  const shown = useShownCategories();
  const ring = (on: boolean) =>
    `relative flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full bg-studio ring-offset-2 ring-offset-paper transition dark:bg-studio-dark dark:ring-offset-ink sm:h-[76px] sm:w-[76px] ${
      on ? 'ring-2 ring-ink dark:ring-paper' : 'ring-1 ring-transparent group-hover:ring-black/20 dark:group-hover:ring-white/25'
    }`;
  const label = (on: boolean) =>
    `mt-2.5 text-[12px] ${on ? 'font-semibold text-ink dark:text-paper' : 'text-black/55 dark:text-white/55'}`;

  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className={`flex min-w-max gap-4 py-2 sm:gap-7 ${shown.length < 4 ? 'justify-center' : 'justify-start lg:justify-center'}`}>
        <li>
          <button type="button" onClick={() => onChange('all')} className="group flex flex-col items-center" aria-pressed={active === 'all'}>
            <span className={ring(active === 'all')}>
              <GridIcon width={22} height={22} />
            </span>
            <span className={label(active === 'all')}>All</span>
          </button>
        </li>
        {shown.length > 0 && <li aria-hidden className="w-px self-stretch bg-line dark:bg-line-dark" />}
        {shown.map((c) => {
          const on = active === c.id;
          return (
            <li key={c.id}>
              <button type="button" onClick={() => onChange(c.id)} className="group flex flex-col items-center" aria-pressed={on}>
                <span className={ring(on)}>
                  <SmartImage src={c.image ?? ''} alt="" className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal" />
                </span>
                <span className={label(on)}>{c.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
