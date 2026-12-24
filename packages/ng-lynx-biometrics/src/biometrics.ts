import { inject, Injectable } from '@angular/core';
import { LYNX_NATIVE_MODULES } from 'ng-lynx';

import { NATIVE_MODULE, type NativeBiometrics, type NativePromptOptions } from './native.js';
import { BiometricsError, type BiometricsAuthenticateOptions, type BiometricsAvailability } from './types.js';

const NO_MODULE =
  'This host app has no biometrics module. Lynx Explorer and the web preview have none; '
  + "an app of your own links it with Lynx Autolink (see ng-lynx-biometrics' README).";

/**
 * Asks the person to confirm who they are with Face ID, Touch ID or a
 * fingerprint: `LAContext` on iOS, AndroidX's `BiometricPrompt` on Android.
 *
 * It answers "is this the phone's owner?" for the app's own screens. It does
 * not protect a secret: code that can change the app can skip the question.
 *
 * ```ts
 * private readonly biometrics = inject(LynxBiometrics);
 *
 * async unlock(): Promise<void> {
 *   try {
 *     await this.biometrics.authenticate({ reason: 'Unlock your notes' });
 *     this.unlocked.set(true);
 *   } catch (error) {
 *     if (error instanceof BiometricsError && error.code === 'canceled') return;
 *     this.problem.set(String(error));
 *   }
 * }
 * ```
 *
 * @public
 */
@Injectable({ providedIn: 'root' })
export class LynxBiometrics {
  private readonly modules = inject(LYNX_NATIVE_MODULES);

  /**
   * What the phone can do now. Never prompts and never rejects: without the
   * native module it's `{ type: 'none', status: 'unavailable', deviceCredential: false }`.
   *
   * The answer changes while the app is in the background, when the person visits
   * Settings, so ask again when it comes back rather than keeping it.
   */
  availability(): Promise<BiometricsAvailability> {
    return new Promise((resolve) => {
      const native = this.native();
      if (native) native.availability((result) => resolve(result));
      else resolve({ type: 'none', status: 'unavailable', deviceCredential: false });
    });
  }

  /**
   * Shows the platform's prompt. Resolves once the person is confirmed, and
   * rejects with a {@link BiometricsError} otherwise, or with a `TypeError`
   * without a `reason`.
   */
  authenticate(options: BiometricsAuthenticateOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const reason = options?.reason?.trim();
      if (!reason) {
        reject(new TypeError('LynxBiometrics.authenticate() needs a reason to show the person.'));
        return;
      }
      const native = this.native();
      if (!native) {
        reject(new BiometricsError('unavailable', NO_MODULE));
        return;
      }
      const request: NativePromptOptions = {
        reason,
        allowDeviceCredential: options.allowDeviceCredential === true,
        // Left out when unset: `undefined` doesn't cross to native as "not there" on every engine.
        ...(options.title ? { title: options.title } : {}),
        ...(options.cancelLabel ? { cancelLabel: options.cancelLabel } : {}),
      };
      native.authenticate(request, (result) => {
        if (result.code === 'ok') resolve();
        else reject(new BiometricsError(result.code, result.message));
      });
    });
  }

  private native(): NativeBiometrics | undefined {
    return (this.modules?.[NATIVE_MODULE] as NativeBiometrics | null | undefined) ?? undefined;
  }
}
