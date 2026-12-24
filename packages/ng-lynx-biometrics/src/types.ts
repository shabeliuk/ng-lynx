/**
 * The phone's sensor. `faceID`, `touchID` and `opticID` on Apple's devices;
 * `fingerprint`, `face` and `iris` on Android. `none` when there is no sensor
 * the app can use.
 *
 * @public
 */
export type BiometryType = 'faceID' | 'touchID' | 'opticID' | 'fingerprint' | 'face' | 'iris' | 'none';

/**
 * Whether a prompt can be shown now:
 *
 * - `ready`: yes.
 * - `notEnrolled`: there is a sensor, but no face or finger is set up (or no
 *   passcode, which both platforms need first).
 * - `lockout`: too many wrong tries. iOS wants the passcode before it works again.
 *   Android doesn't say so beforehand: there it is `ready`, and
 *   `authenticate()` rejects with `lockout`.
 * - `denied`: iOS only. The person turned Face ID off for this app; only they can
 *   turn it on again, in Settings.
 * - `unavailable`: no sensor, or no native module in this host app.
 *
 * @public
 */
export type BiometricsStatus = 'ready' | 'notEnrolled' | 'lockout' | 'denied' | 'unavailable';

/** What {@link LynxBiometrics.availability} answers. @public */
export interface BiometricsAvailability {
  readonly type: BiometryType;
  readonly status: BiometricsStatus;
  /**
   * Whether the phone has a passcode, PIN or pattern, which
   * `allowDeviceCredential` lets the person use instead.
   */
  readonly deviceCredential: boolean;
}

/** Options for {@link LynxBiometrics.authenticate}. @public */
export interface BiometricsAuthenticateOptions {
  /**
   * Why the app asks, for the person to read. Touch ID, the passcode screen and
   * Android's prompt show it. Face ID shows the app's
   * `NSFaceIDUsageDescription` once, then only its own animation.
   */
  readonly reason: string;
  /** Let the person use the passcode, PIN or pattern instead. Default `false`. */
  readonly allowDeviceCredential?: boolean;
  /** Android: the prompt's title. Default: the app's name. iOS draws its own. */
  readonly title?: string;
  /**
   * The label of the button that closes the prompt. Default: the system's own.
   * Android shows none with `allowDeviceCredential`.
   */
  readonly cancelLabel?: string;
}

/**
 * Why {@link LynxBiometrics.authenticate} rejected:
 *
 * - `canceled`: the person closed the prompt, or the system did (the app went to
 *   the background, the page was closed).
 * - `failed`: the person wasn't recognised in the tries the system allows, or the
 *   platform reported something else. The message says which.
 * - `busy`: a prompt is already open.
 * - `notEnrolled`, `lockout`, `denied`, `unavailable`: as in {@link BiometricsStatus}.
 *
 * @public
 */
export type BiometricsErrorCode =
  | 'canceled'
  | 'failed'
  | 'busy'
  | 'notEnrolled'
  | 'lockout'
  | 'denied'
  | 'unavailable';

/** What {@link LynxBiometrics.authenticate} rejects with. Read `code`, not the text. @public */
export class BiometricsError extends Error {
  override readonly name = 'BiometricsError';

  constructor(
    readonly code: BiometricsErrorCode,
    message?: string,
  ) {
    super(message || `Biometrics: ${code}`);
    // A build for ES5-style classes would otherwise lose `instanceof`.
    Object.setPrototypeOf(this, BiometricsError.prototype);
  }
}
