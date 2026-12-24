/**
 * What the native halves (ios/, android/) and this package's JavaScript say to
 * each other. Change one and the other two have to follow.
 */
import type { BiometricsAvailability, BiometricsErrorCode } from './types.js';

/** The name both native halves register themselves under. */
export const NATIVE_MODULE = 'NgLynxBiometrics';

/** What `authenticate` sends down. Only fields that are set. */
export interface NativePromptOptions {
  reason: string;
  allowDeviceCredential: boolean;
  title?: string;
  cancelLabel?: string;
}

/** What `authenticate` answers with. */
export interface NativePromptResult {
  code: 'ok' | BiometricsErrorCode;
  message?: string;
}

/** The native module. Each method calls back exactly once. */
export interface NativeBiometrics {
  availability(callback: (result: BiometricsAvailability) => void): void;
  authenticate(options: NativePromptOptions, callback: (result: NativePromptResult) => void): void;
}
