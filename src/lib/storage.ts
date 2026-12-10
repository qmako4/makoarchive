import { useEffect, useState } from 'react';

export function readStorage<T>(key: string, fallback: T, validate?: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

/** useState that persists to localStorage as JSON. */
export function usePersistentState<T>(key: string, fallback: T, validate?: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => readStorage(key, fallback, validate));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or disabled — ignore */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
