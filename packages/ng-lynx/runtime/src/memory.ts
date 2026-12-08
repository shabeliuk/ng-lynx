/**
 * `onLynxLowMemory()` — the engine's low-memory warning (`MemoryEvent` on the
 * API site): `__OnLowMemory` on `lynx.getNative()`, with a pressure level.
 *
 * The host starts it, by calling `LynxEnv.trimMemory(level)`. Lynx Explorer 4.2
 * didn't deliver a simulated memory warning on either platform, so this has only
 * run against the test mock.
 */
import { DestroyRef, inject } from '@angular/core';

/**
 * How hard the device is pressing for memory, from the engine's
 * `MemoryPressureLevel` (0, 1, 2).
 *
 * @experimental
 */
export type LynxMemoryPressure = 'none' | 'moderate' | 'critical';

const LEVELS: readonly LynxMemoryPressure[] = ['none', 'moderate', 'critical'];
const EVENT = '__OnLowMemory';

type Listener = (event: { data?: unknown }) => void;

interface NativeContext {
  addEventListener(type: string, listener: Listener): void;
  removeEventListener(type: string, listener: Listener): void;
}

declare const __DEV__: boolean;

// eslint-disable-next-line no-var
declare var lynx: { getNative?(): NativeContext | null | undefined } | null | undefined;

/** The caller's `DestroyRef`, when there is one: `inject` throws outside an injection context. */
function currentDestroyRef(): DestroyRef | null {
  try {
    return inject(DestroyRef, { optional: true });
  } catch {
    return null;
  }
}

/**
 * Call `handler` when the engine warns that memory is low, so the app can drop
 * what it can load again: decoded data, caches, off-screen state.
 *
 * Called in an injection context (a constructor, a field initializer) it stops
 * with that component or service. Elsewhere, call the returned function.
 *
 * The host app has to pass the system's warning on with `LynxEnv.trimMemory`.
 *
 * @example
 * ```ts
 * export class PhotoCache {
 *   private readonly photos = new Map<string, Photo>();
 *   private readonly stop = onLynxLowMemory(() => this.photos.clear());
 * }
 * ```
 * @experimental
 */
export function onLynxLowMemory(handler: (level: LynxMemoryPressure) => void): () => void {
  const native = typeof lynx === 'undefined' ? undefined : lynx?.getNative?.();
  if (!native) {
    if (__DEV__) {
      console.warn('[ng-lynx] onLynxLowMemory: lynx.getNative is unavailable here, so no warning will arrive.');
    }
    return () => {};
  }
  const listener: Listener = (event) => {
    const raw = Array.isArray(event.data) ? event.data[0] : event.data;
    handler(LEVELS[Number(raw)] ?? 'moderate');
  };
  native.addEventListener(EVENT, listener);
  const stop = () => native.removeEventListener(EVENT, listener);
  currentDestroyRef()?.onDestroy(stop);
  return stop;
}
