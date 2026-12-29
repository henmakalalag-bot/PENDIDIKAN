import { useEffect, useState } from 'react';

export const AUTOSAVE_EVENT = 'hm-autosave';

export function useLocalStorage<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // Ignore malformed storage entries and fall back to seed data
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      window.dispatchEvent(
        new CustomEvent(AUTOSAVE_EVENT, { detail: { key, savedAt: new Date().toISOString() } }),
      );
    } catch {
      // Ignore quota exceeded errors gracefully
    }
  }, [key, value]);

  return [value, setValue];
}
