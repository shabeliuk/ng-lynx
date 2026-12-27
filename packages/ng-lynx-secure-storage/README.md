# ng-lynx-secure-storage

**Keep tokens and other secrets encrypted on the phone, and lock them behind Face ID or a fingerprint.**

Built for [ng-lynx](https://github.com/shabeliuk/ng-lynx): an Angular service over the **Keychain** on iOS and the **Android Keystore** on
Android, with the native code in the package.

<img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/device-security-storage.jpg" width="240" alt="The secure storage screen of the example app">

## Use it for

- **Staying signed in:** refresh tokens and session data that survive a restart.
- **API keys and personal details** the person typed in, such as account numbers.
- **Extra protection for the sensitive ones:** the system hands them over only after a face or finger.

It's for secrets and other small values, not a database for large lists.

## Quick start

```bash
npm install ng-lynx-secure-storage
```

```ts
import { LynxSecureStorage } from 'ng-lynx-secure-storage';

private readonly storage = inject(LynxSecureStorage);

await this.storage.setItem('session', { user: 'u1', token }, { requireBiometrics: true });
// Later. Face ID or the fingerprint prompt comes first:
const session = await this.storage.getItem<Session>('session', { reason: 'Sign in' });
```

Without `requireBiometrics` nothing is asked. With it, a new face or finger on the phone ends the value for
good, and `getItem()` resolves `null`.

## Why you'll like it

- **Never a silent fallback.** Where nothing can encrypt, every method rejects with `unavailable`.
- **Typed values.** Store an object, read it back with `getItem<Session>()`.
- **Stays on this phone.** Values don't move to another device through a backup.
- **Testable without a phone.** A fake ships with the package.

## Where it runs

iOS 15 and Android 6 or later, with ng-lynx 1.4 or later and a **host app of your own** on Lynx 4.0 or later.
Lynx Explorer and the web preview have no such module.

Tested on the iOS simulator, an iPhone 14 Pro with Face ID and the Android emulator. **Not yet on a real
Android phone or with Touch ID.**

## Install

```bash
npm install ng-lynx-secure-storage
```

[Lynx Autolink](https://lynxjs.org/) finds the package in `node_modules` and registers its module.

**iOS.** With `cocoapods-lynx-library` in your Gemfile and `use_lynx_library!` in your target, run
`pod install`. For values behind biometrics, say in `Info.plist` why you use Face ID:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Signs you in.</string>
```

**Android.** With the Gradle plugins `org.lynxsdk.lynx.library-settings` and
`org.lynxsdk.lynx.library-build`, there is nothing to add: the manifest brings `USE_BIOMETRIC`.
For values behind biometrics, the activity that shows the page has to be a `FragmentActivity`, such
as `AppCompatActivity`.

## Test

```ts
import { fakeSecureStorage } from 'ng-lynx-secure-storage/testing';

const phone = fakeSecureStorage();
const fixture = await renderLynxComponent(LoginComponent, {
  providers: [provideLynxNativeModules({ ...phone.modules })],
});
phone.answerNext('canceled');
```

The whole guide, with every error code and what survives a backup:
[Secure storage](https://github.com/shabeliuk/ng-lynx/blob/main/docs/native/secure-storage.md).

Apache-2.0.
