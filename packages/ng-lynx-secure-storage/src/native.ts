/**
 * What the native halves (ios/, android/) and this package's JavaScript say to
 * each other. Change one and the other two have to follow.
 */
import type { SecureStorageErrorCode } from './types.js';

/** The name both native halves register themselves under. */
export const NATIVE_MODULE = 'NgLynxSecureStorage';

/** What `getItem` sends down. Only fields that are set. */
export interface NativeGetOptions {
  key: string;
  reason?: string;
  title?: string;
  cancelLabel?: string;
}

/** What `setItem` sends down. */
export interface NativeSetOptions {
  key: string;
  /** JSON. */
  value: string;
  requireBiometrics: boolean;
}

/** What every method answers with. */
export interface NativeStorageResult {
  /** `needsReason`: the value is behind biometrics and there was no `reason`. */
  code: 'ok' | 'needsReason' | SecureStorageErrorCode;
  message?: string;
  /** `getItem`: the stored text. Left out when there is none. */
  value?: string;
  /** `hasItem`. */
  found?: boolean;
}

type Answer = (result: NativeStorageResult) => void;

/** The native module. Each method calls back exactly once. */
export interface NativeSecureStorage {
  getItem(options: NativeGetOptions, callback: Answer): void;
  setItem(options: NativeSetOptions, callback: Answer): void;
  hasItem(options: { key: string }, callback: Answer): void;
  removeItem(options: { key: string }, callback: Answer): void;
  clear(callback: Answer): void;
}
