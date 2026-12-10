import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AGENT_STORAGE_KEY, AGENTS, DEFAULT_AGENT, isAgentId, type Agent, type AgentId } from '../config/agents';
import {
  CURRENCIES,
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  formatPrice,
  type Currency,
  type CurrencyCode,
} from '../config/currencies';
import { usePersistentState } from '../lib/storage';
import type { HaulEntry } from '../types';

type Theme = 'light' | 'dark';

interface AppState {
  agent: Agent;
  setAgent: (id: AgentId) => void;
  currency: Currency;
  setCurrency: (code: CurrencyCode) => void;
  price: (cny: number) => string;
  theme: Theme;
  toggleTheme: () => void;
  haul: HaulEntry[];
  haulCount: number;
  addToHaul: (entry: Omit<HaulEntry, 'key' | 'qty'>) => void;
  updateQty: (key: string, qty: number) => void;
  removeFromHaul: (key: string) => void;
  clearHaul: () => void;
  haulOpen: boolean;
  setHaulOpen: (v: boolean) => void;
  converter: { open: boolean; initial: string };
  openConverter: (initial?: string) => void;
  closeConverter: () => void;
  toast: string | null;
  notify: (msg: string) => void;
  favorites: string[];
  isFavorite: (itemId: string) => boolean;
  toggleFavorite: (itemId: string) => void;
  menuOpen: boolean;
  setMenuOpen: (v: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

const isCurrency = (v: unknown): v is CurrencyCode => typeof v === 'string' && v in CURRENCIES;
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isHaul = (v: unknown): v is HaulEntry[] =>
  Array.isArray(v) && v.every((e) => e && typeof e === 'object' && 'itemId' in e && 'key' in e);

export function AppProvider({ children }: { children: ReactNode }) {
  const [agentId, setAgentId] = usePersistentState<AgentId>(AGENT_STORAGE_KEY, DEFAULT_AGENT, isAgentId);
  const [currencyCode, setCurrencyCode] = usePersistentState<CurrencyCode>(
    CURRENCY_STORAGE_KEY,
    DEFAULT_CURRENCY,
    isCurrency,
  );
  const [haul, setHaul] = usePersistentState<HaulEntry[]>('ma:haul', [], isHaul);
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  const [haulOpen, setHaulOpen] = useState(false);
  const [favorites, setFavorites] = usePersistentState<string[]>('ma:favorites', [], isStringArray);
  const [menuOpen, setMenuOpen] = useState(false);
  const [converter, setConverter] = useState({ open: false, initial: '' });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0E0E10' : '#FAFAFA');
    try {
      localStorage.setItem('ma:theme-v2', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const addToHaul = useCallback(
    (e: Omit<HaulEntry, 'key' | 'qty'>) => {
      const key = `${e.itemId}|${e.variant}|${e.size}`;
      setHaul((prev) => {
        const found = prev.find((p) => p.key === key);
        if (found) return prev.map((p) => (p.key === key ? { ...p, qty: p.qty + 1 } : p));
        return [...prev, { ...e, key, qty: 1 }];
      });
      notify('Added to your haul');
    },
    [setHaul, notify],
  );

  const value = useMemo<AppState>(() => {
    const currency = CURRENCIES[currencyCode];
    return {
      agent: AGENTS[agentId],
      setAgent: setAgentId,
      currency,
      setCurrency: setCurrencyCode,
      price: (cny) => formatPrice(cny, currencyCode),
      theme,
      toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      haul,
      haulCount: haul.reduce((n, e) => n + e.qty, 0),
      addToHaul,
      updateQty: (key, qty) =>
        setHaul((prev) => (qty <= 0 ? prev.filter((p) => p.key !== key) : prev.map((p) => (p.key === key ? { ...p, qty } : p)))),
      removeFromHaul: (key) => setHaul((prev) => prev.filter((p) => p.key !== key)),
      clearHaul: () => setHaul([]),
      haulOpen,
      setHaulOpen,
      converter,
      openConverter: (initial = '') => setConverter({ open: true, initial }),
      closeConverter: () => setConverter({ open: false, initial: '' }),
      toast,
      notify,
      favorites,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite: (id) => {
        const on = favorites.includes(id);
        setFavorites(on ? favorites.filter((f) => f !== id) : [...favorites, id]);
        notify(on ? 'Removed from favorites' : 'Saved to favorites');
      },
      menuOpen,
      setMenuOpen,
    };
  }, [agentId, currencyCode, theme, haul, haulOpen, converter, toast, addToHaul, notify, setAgentId, setCurrencyCode, setHaul, favorites, setFavorites, menuOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppProvider>');
  return v;
}
