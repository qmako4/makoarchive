import { useApp } from '../context/AppContext';
import type { RouteName } from '../lib/router';
import { ChatIcon, GridIcon, HeartIcon, HomeIcon } from './Icons';

const TABS = [
  { path: '/', label: 'Home', match: ['catalog'], Icon: HomeIcon },
  { path: '/catalog', label: 'Catalog', match: ['browse'], Icon: GridIcon },
  { path: '/reviews', label: 'Reviews', match: ['reviews'], Icon: ChatIcon },
  { path: '/favorites', label: 'Favorites', match: ['favorites'], Icon: HeartIcon },
] as const;

/** Mobile-only app-style tab bar. */
export function BottomTabs({ active, onNavigate }: { active: RouteName; onNavigate: (path: string) => void }) {
  const { favorites } = useApp();
  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-line-dark/80 dark:bg-ink/95 md:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {TABS.map(({ path, label, match, Icon }) => {
          const on = (match as readonly string[]).includes(active);
          return (
            <li key={path}>
              <a
                href={path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(path);
                }}
                aria-current={on ? 'page' : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-[11px] ${
                  on ? 'font-semibold text-ink dark:text-paper' : 'text-black/50 dark:text-white/50'
                }`}
              >
                <Icon width={23} height={23} strokeWidth={on ? 1.9 : 1.6} />
                {label}
                {label === 'Favorites' && favorites.length > 0 && (
                  <span className="absolute right-[calc(50%-20px)] top-2 min-w-[16px] rounded-full bg-[#E11D48] px-1 text-[9.5px] font-bold leading-4 text-white">
                    {favorites.length}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
