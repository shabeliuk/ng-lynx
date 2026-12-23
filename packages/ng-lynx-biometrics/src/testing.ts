/**
 * A stand-in for the phone, for unit tests and for trying a screen in the web
 * preview. No sensor and no native module needed.
 *
 * ```ts
 * const phone = fakeBiometrics();
 * const fixture = await renderLynxComponent(NotesComponent, {
 *   providers: [provideLynxNativeModules({ ...phone.modules })],
 * });
 *
 * phone.answerNext('canceled');
 * await fixture.fire(fixture.getByText('Unlock'), 'tap');
 * fixture.getByText('Locked');
 * ```
 *
 * @packageDocumentation
 */
import { NATIVE_MODULE, type NativeBiometrics, type NativePromptOptions, type NativePromptResult } from './native.js';
import type { BiometricsAvailability, BiometricsErrorCode } from './types.js';

/** The fake phone {@link fakeBiometrics} makes. @public */
export interface FakeBiometrics {
  /** For `provideLynxNativeModules()`. Spread it next to other fakes. */
  readonly modules: Record<string, unknown>;
  /** Every prompt shown so far, with the options it was shown with. */
  readonly prompts: readonly NativePromptOptions[];
  /** Change what the phone has, such as a face that was removed in Settings. */
  setAvailability(change: Partial<BiometricsAvailability>): void;
  /**
   * Answer the next prompt with this instead of what the phone's state gives.
   * Call it several times to line up several answers.
   */
  answerNext(code: 'ok' | BiometricsErrorCode, message?: string): void;
}

/**
 * A phone with Face ID and a passcode set up, where the person is always
 * recognised, unless you say otherwise.
 *
 * @public
 */
export function fakeBiometrics(initial: Partial<BiometricsAvailability> = {}): FakeBiometrics {
  let state: BiometricsAvailability = { type: 'faceID', status: 'ready', deviceCredential: true, ...initial };
  const prompts: NativePromptOptions[] = [];
  const answers: NativePromptResult[] = [];

  const native: NativeBiometrics = {
    // A turn later, as a real module answers.
    availability: (callback) => void Promise.resolve().then(() => callback({ ...state })),
    authenticate: (options, callback) => {
      const answer = answers.shift() ?? { code: fromState(state, options) };
      // The platforms show nothing when they can't ask.
      if (answer.code === 'ok' || answer.code === 'canceled' || answer.code === 'failed') prompts.push(options);
      void Promise.resolve().then(() => callback(answer));
    },
  };

  return {
    modules: { [NATIVE_MODULE]: native },
    prompts,
    setAvailability: (change) => {
      state = { ...state, ...change };
    },
    answerNext: (code, message) => {
      answers.push(message === undefined ? { code } : { code, message });
    },
  };
}

function fromState(state: BiometricsAvailability, options: NativePromptOptions): NativePromptResult['code'] {
  if (options.allowDeviceCredential && state.deviceCredential) return 'ok';
  return state.status === 'ready' ? 'ok' : state.status;
}
