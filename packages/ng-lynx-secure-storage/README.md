# ng-lynx-secure-storage

Encrypted storage for tokens and other secrets in [ng-lynx](https://github.com/shabeliuk/ng-lynx)
apps: the Keychain on iOS, the Android Keystore on Android. A value can be put behind Face ID,
Touch ID or a fingerprint.

```ts
import { LynxSecureStorage } from 'ng-lynx-secure-storage';

private readonly storage = inject(LynxSecureStorage);

await this.storage.setItem('session', { user: 'u1', token }, { requireBiometrics: true });
// Later. Face ID or the fingerprint prompt comes first:
const session = await this.storage.getItem<Session>('session', { reason: 'Sign in' });
```

Without `requireBiometrics` nothing is asked. With it, a new face or finger on the phone ends the
value for good, and `getItem()` resolves `null`.

**It needs ng-lynx 1.4 or later and a host app of your own** on Lynx 4.0 or later. Lynx Explorer and
the web preview have no such module: there every method rejects with `unavailable`, rather than
storing a secret unencrypted.

**Status:** tested on the iOS simulator and the Android emulator, not yet on a real phone.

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
