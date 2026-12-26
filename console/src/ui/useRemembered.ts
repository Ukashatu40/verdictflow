import { useState } from 'react';

/** A choice about how things look. It stays in this browser. */
export function useRemembered<T extends string>(key: string, options: readonly T[], first: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const kept = localStorage.getItem(key);
      return options.find((o) => o === kept) ?? first;
    } catch {
      return first; // storage is blocked
    }
  });
  return [
    value,
    (next) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        // the choice lasts until the page is closed
      }
    },
  ];
}
