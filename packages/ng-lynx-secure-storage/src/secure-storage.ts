import { inject, Injectable } from '@angular/core';
import { LYNX_NATIVE_MODULES } from 'ng-lynx';

import { NATIVE_MODULE, type NativeSecureStorage, type NativeStorageResult } from './native.js';
import { SecureStorageError, type SecureStorageGetOptions, type SecureStorageSetOptions } from './types.js';

const NO_MODULE =
  'This host app has no secure storage module. Lynx Explorer and the web preview have none; '
  + "an app of your own links it with Lynx Autolink (see ng-lynx-secure-storage' README).";

/**
 * Keeps tokens and other small secrets on the phone, encrypted, after the app
 * closes: in the Keychain on iOS, and in files sealed by an Android Keystore key.
 *
 * ```ts
 * private readonly storage = inject(LynxSecureStorage);
 *
 * await this.storage.setItem('session', { user: 'u1', token }, { requireBiometrics: true });
 * // Later. Face ID or the fingerprint prompt comes first:
 * const session = await this.storage.getItem<Session>('session', { reason: 'Sign in' });
 * ```
 *
 * Without the native module every method rejects with `unavailable`. It never
 * falls back to a store that isn't encrypted, or that forgets.
 *
 * @public
 */
@Injectable({ providedIn: 'root' })
export class LynxSecureStorage {
  private readonly modules = inject(LYNX_NATIVE_MODULES);

  /**
   * The value under `key`, or `null` if there is none. A value stored with
   * `requireBiometrics` shows the prompt first and needs a `reason`: without one
   * it rejects with a `TypeError`.
   */
  async getItem<T = unknown>(key: string, options: SecureStorageGetOptions = {}): Promise<T | null> {
    checkKey(key);
    const reason = options.reason?.trim();
    const result = await this.ask((native, answer) =>
      native.getItem(
        {
          key,
          // Left out when unset: `undefined` doesn't cross to native as "not there" on every engine.
          ...(reason ? { reason } : {}),
          ...(options.title ? { title: options.title } : {}),
          ...(options.cancelLabel ? { cancelLabel: options.cancelLabel } : {}),
        },
        answer,
      ),
    );
    return typeof result.value === 'string' ? (JSON.parse(result.value) as T) : null;
  }

  /**
   * Stores `value` as JSON under `key`, in place of what was there. Rejects with
   * a `TypeError` for something JSON has no text for, such as `undefined`.
   */
  async setItem<T = unknown>(key: string, value: T, options: SecureStorageSetOptions = {}): Promise<void> {
    checkKey(key);
    const json = JSON.stringify(value) as string | undefined;
    if (json === undefined) throw new TypeError(`LynxSecureStorage.setItem('${key}') got a value JSON can't hold.`);
    await this.ask((native, answer) =>
      native.setItem({ key, value: json, requireBiometrics: options.requireBiometrics === true }, answer),
    );
  }

  /**
   * Whether there is a value under `key`. Never prompts, so it can decide
   * whether to offer "Sign in with Face ID" at all.
   */
  async hasItem(key: string): Promise<boolean> {
    checkKey(key);
    return (await this.ask((native, answer) => native.hasItem({ key }, answer))).found === true;
  }

  /** Removes the value under `key`, if there is one. Never prompts. */
  async removeItem(key: string): Promise<void> {
    checkKey(key);
    await this.ask((native, answer) => native.removeItem({ key }, answer));
  }

  /** Removes everything this service has stored. Never prompts. */
  async clear(): Promise<void> {
    await this.ask((native, answer) => native.clear(answer));
  }

  private ask(
    call: (native: NativeSecureStorage, answer: (result: NativeStorageResult) => void) => void,
  ): Promise<NativeStorageResult> {
    return new Promise((resolve, reject) => {
      const native = this.modules?.[NATIVE_MODULE] as NativeSecureStorage | null | undefined;
      if (!native) {
        reject(new SecureStorageError('unavailable', NO_MODULE));
        return;
      }
      call(native, (result) => {
        if (result.code === 'ok') resolve(result);
        else if (result.code === 'needsReason') {
          reject(new TypeError('This value is behind biometrics: LynxSecureStorage.getItem() needs a reason to show the person.'));
        } else reject(new SecureStorageError(result.code, result.message));
      });
    });
  }
}

function checkKey(key: string): void {
  if (typeof key !== 'string' || !key) throw new TypeError('LynxSecureStorage needs a key: a string that is not empty.');
}
