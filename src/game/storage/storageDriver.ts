/**
 * Low-level key-value storage driver interface.
 * Keeps persistence mechanics strictly separated from data format,
 * migration logic, and gameplay rules.
 */
export interface IKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * In-memory storage driver used for headless tests, SSR/server contexts,
 * or safe fallback when browser localStorage is unavailable.
 */
export function createMemoryStorageDriver(initialData?: Record<string, string>): IKeyValueStorage {
  const store = new Map<string, string>(Object.entries(initialData || {}));
  return {
    getItem(key: string): string | null {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    }
  };
}

/**
 * Default browser localStorage driver with safe fallback to memory storage
 * when running outside a browser or when storage quota/privacy blocks access.
 */
export function createLocalStorageDriver(): IKeyValueStorage {
  const fallback = createMemoryStorageDriver();

  const hasBrowserStorage = (): boolean => {
    try {
      return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
    } catch {
      return false;
    }
  };

  return {
    getItem(key: string): string | null {
      if (!hasBrowserStorage()) return fallback.getItem(key);
      try {
        return window.localStorage.getItem(key);
      } catch {
        return fallback.getItem(key);
      }
    },
    setItem(key: string, value: string): void {
      if (!hasBrowserStorage()) {
        fallback.setItem(key, value);
        return;
      }
      try {
        window.localStorage.setItem(key, value);
      } catch (err) {
        console.warn('[FarmSim] Gagal menulis ke localStorage, menggunakan fallback memori:', err);
        fallback.setItem(key, value);
      }
    },
    removeItem(key: string): void {
      if (!hasBrowserStorage()) {
        fallback.removeItem(key);
        return;
      }
      try {
        window.localStorage.removeItem(key);
      } catch {
        fallback.removeItem(key);
      }
    }
  };
}
