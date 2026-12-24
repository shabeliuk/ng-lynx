/**
 * A stand-in for the phone, for unit tests and for trying a screen in the web
 * preview. It keeps values in memory, unencrypted.
 *
 * ```ts
 * const phone = fakeSecureStorage();
 * const fixture = await renderLynxComponent(LoginComponent, {
 *   providers: [provideLynxNativeModules({ ...phone.modules })],
 * });
 *
 * phone.answerNext('canceled');
 * await fixture.fire(fixture.getByText('Sign in with Face ID'), 'tap');
 * ```
 *
 * @packageDocumentation
 */
import { NATIVE_MODULE, type NativeGetOptions, type NativeSecureStorage, type NativeStorageResult } from './native.js';
import type { SecureStorageErrorCode } from './types.js';

/** What the fake phone holds under one key. @public */
export interface FakeSecureItem {
  /** The JSON the service stored. */
  readonly value: string;
  readonly requireBiometrics: boolean;
}

/** The fake phone {@link fakeSecureStorage} makes. @public */
export interface FakeSecureStorage {
  /** For `provideLynxNativeModules()`. Spread it next to other fakes. */
  readonly modules: Record<string, unknown>;
  /** What is stored now. */
  readonly items: ReadonlyMap<string, FakeSecureItem>;
  /** Every prompt shown so far, with the options it was shown with. */
  readonly prompts: readonly NativeGetOptions[];
  /**
   * Answer the next prompt with this instead of a match. Call it several times
   * to line up several answers.
   */
  answerNext(code: 'ok' | SecureStorageErrorCode, message?: string): void;
  /** Whether a value can be put behind biometrics, and why not. */
  setBiometrics(status: 'ready' | 'notEnrolled' | 'denied' | 'unavailable'): void;
  /** Someone adds a face or finger in Settings: every value behind biometrics is gone. */
  enrolAnother(): void;
}

/**
 * An empty store, on a phone with a face or finger set up that is always
 * recognised, unless you say otherwise.
 *
 * @public
 */
export function fakeSecureStorage(): FakeSecureStorage {
  const items = new Map<string, FakeSecureItem>();
  const prompts: NativeGetOptions[] = [];
  const answers: NativeStorageResult[] = [];
  let biometrics: 'ready' | 'notEnrolled' | 'denied' | 'unavailable' = 'ready';

  const get = (options: NativeGetOptions): NativeStorageResult => {
    const item = items.get(options.key);
    if (!item) return { code: 'ok' };
    if (item.requireBiometrics) {
      if (!options.reason) return { code: 'needsReason' };
      const answer = answers.shift() ?? { code: biometrics === 'ready' ? 'ok' : biometrics };
      // The platforms show nothing when they can't ask.
      if (answer.code === 'ok' || answer.code === 'canceled' || answer.code === 'failed') prompts.push(options);
      if (answer.code !== 'ok') return answer;
    }
    return { code: 'ok', value: item.value };
  };

  const native: NativeSecureStorage = {
    // A turn later, as a real module answers.
    getItem: (options, callback) => later(callback, get(options)),
    setItem: ({ key, value, requireBiometrics }, callback) => {
      if (requireBiometrics && biometrics !== 'ready') return later(callback, { code: biometrics });
      items.set(key, { value, requireBiometrics });
      later(callback, { code: 'ok' });
    },
    hasItem: ({ key }, callback) => later(callback, { code: 'ok', found: items.has(key) }),
    removeItem: ({ key }, callback) => {
      items.delete(key);
      later(callback, { code: 'ok' });
    },
    clear: (callback) => {
      items.clear();
      later(callback, { code: 'ok' });
    },
  };

  return {
    modules: { [NATIVE_MODULE]: native },
    items,
    prompts,
    answerNext: (code, message) => {
      answers.push(message === undefined ? { code } : { code, message });
    },
    setBiometrics: (status) => {
      biometrics = status;
    },
    enrolAnother: () => {
      for (const [key, item] of items) if (item.requireBiometrics) items.delete(key);
    },
  };
}

function later(callback: (result: NativeStorageResult) => void, result: NativeStorageResult): void {
  void Promise.resolve().then(() => callback(result));
}
