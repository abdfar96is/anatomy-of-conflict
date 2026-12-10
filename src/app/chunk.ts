// A part of the app's code that stays out of the first load: a feature's panel is fetched the first time it is
// needed, and React renders it once it is in. After a failed fetch the next ask tries again, and a toast says so.

import { createElement, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { translate } from '../i18n/strings';
import { emit } from './events';
import { useAtlas } from './store';

export interface Chunk {
  /** Ask for the code (once; again after a failure). */
  want(): void;
  /** Renders the component once its code is in, and `fallback` until then. */
  View: ComponentType<{ fallback: ReactNode }>;
}

export function chunk(name: string, load: () => Promise<ComponentType>): Chunk {
  let C: ComponentType | null = null;
  let loading = false;
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
  const get = () => C;
  return {
    want() {
      if (C || loading) return;
      loading = true;
      load().then(
        (c) => { C = c; },
        (err: unknown) => { console.error(`[atlas] the ${name} code failed to load`, err); emit('toast', translate(useAtlas.getState().lang, 'partFailed')); },
      ).finally(() => { loading = false; for (const l of listeners) l(); });
    },
    View({ fallback }) {
      const c = useSyncExternalStore(subscribe, get, get);
      return c ? createElement(c) : fallback;
    },
  };
}
