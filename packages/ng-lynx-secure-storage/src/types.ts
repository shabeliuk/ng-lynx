/** Options for {@link LynxSecureStorage.setItem}. @public */
export interface SecureStorageSetOptions {
  /**
   * Hand the value out only after Face ID, Touch ID or a fingerprint, each time.
   * Storing it asks nothing. Default `false`.
   *
   * The value is gone for good once a face or finger is added on the phone, or
   * the passcode is turned off: `getItem()` then resolves `null`.
   */
  readonly requireBiometrics?: boolean;
}

/** Options for {@link LynxSecureStorage.getItem}, for a value stored with `requireBiometrics`. @public */
export interface SecureStorageGetOptions {
  /**
   * Why the app asks, for the person to read. Required for a value behind
   * biometrics, and not used for another.
   */
  readonly reason?: string;
  /** Android: the prompt's title. Default: the app's name. iOS draws its own. */
  readonly title?: string;
  /** The label of the button that closes the prompt. Default: the system's own. */
  readonly cancelLabel?: string;
}

/**
 * Why a call rejected:
 *
 * - `unavailable`: no native module in this host app or, with
 *   `requireBiometrics`, no sensor.
 * - `failed`: the platform's store reported something else. The message says what.
 *
 * Only for values behind biometrics:
 *
 * - `canceled`: the person closed the prompt, or the system did.
 * - `busy`: a prompt is already open.
 * - `lockout`: too many wrong tries.
 * - `notEnrolled`: no face, finger or passcode is set up.
 * - `denied`: iOS only. The person turned Face ID off for this app.
 *
 * @public
 */
export type SecureStorageErrorCode =
  | 'unavailable'
  | 'failed'
  | 'canceled'
  | 'busy'
  | 'lockout'
  | 'notEnrolled'
  | 'denied';

/** What {@link LynxSecureStorage} rejects with. Read `code`, not the text. @public */
export class SecureStorageError extends Error {
  override readonly name = 'SecureStorageError';

  constructor(
    readonly code: SecureStorageErrorCode,
    message?: string,
  ) {
    super(message || `Secure storage: ${code}`);
    // A build for ES5-style classes would otherwise lose `instanceof`.
    Object.setPrototypeOf(this, SecureStorageError.prototype);
  }
}
