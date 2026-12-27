# ng-lynx-biometrics

**Face ID, Touch ID and fingerprint for your Angular mobile app, as one injectable service.**

Built for [ng-lynx](https://github.com/shabeliuk/ng-lynx): you call `LynxBiometrics` as you call any Angular service, and the iOS and Android
code comes in the package.

<img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/device-security-biometrics.jpg" width="240" alt="The biometrics screen of the example app">

## Use it for

- **Unlocking the app** or a private screen: notes, health records, an account overview.
- **Confirming an action**, such as a payment or a change of address, before your code goes on.
- **Offering "Sign in with Face ID"** only on phones that can do it: `availability()` tells you, without a prompt.

A "yes" tells your code the phone's owner is there. For a secret, such as a token, use
[ng-lynx-secure-storage](https://www.npmjs.com/package/ng-lynx-secure-storage): there the system itself holds
the value back until the check.

## Quick start

```bash
npm install ng-lynx-biometrics
```

```ts
import { BiometricsError, LynxBiometrics } from 'ng-lynx-biometrics';

private readonly biometrics = inject(LynxBiometrics);

async unlock(): Promise<void> {
  try {
    await this.biometrics.authenticate({ reason: 'Unlock your notes' });
    this.unlocked.set(true);
  } catch (error) {
    if (error instanceof BiometricsError && error.code === 'canceled') return;
    this.problem.set(String(error));
  }
}
```

## Why you'll like it

- **No native code to write.** Lynx Autolink finds the package and registers it.
- **Clear errors.** Every failure has a `code` to decide on, such as `canceled` or `lockout`.
- **Testable without a phone.** A fake ships with the package.
- **Only what you use.** An app without this package links no biometrics code.

## Where it runs

iOS 15 and Android 6 or later, with ng-lynx 1.4 or later and a **host app of your own** on Lynx 4.0 or later.
Lynx Explorer and the web preview have no biometrics module: there the service answers `unavailable` and
nothing breaks.

Tested on the iOS simulator, an iPhone 14 Pro with Face ID and the Android emulator. **Not yet on a real
Android phone or with Touch ID.**

## Install

```bash
npm install ng-lynx-biometrics
```

[Lynx Autolink](https://lynxjs.org/) finds the package in `node_modules` and registers its module.

**iOS.** With `cocoapods-lynx-library` in your Gemfile and `use_lynx_library!` in your target, run
`pod install`. Add why you use Face ID to `Info.plist`, or the service answers `unavailable`:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Unlocks your notes.</string>
```

**Android.** With the Gradle plugins `org.lynxsdk.lynx.library-settings` and
`org.lynxsdk.lynx.library-build`, there is nothing to add: the manifest brings `USE_BIOMETRIC`.
The activity that shows the page has to be a `FragmentActivity`, such as `AppCompatActivity`.

## Test

```ts
import { fakeBiometrics } from 'ng-lynx-biometrics/testing';

const phone = fakeBiometrics();
const fixture = await renderLynxComponent(NotesComponent, {
  providers: [provideLynxNativeModules({ ...phone.modules })],
});
phone.answerNext('canceled');
```

The whole guide, with every status and error code:
[Biometrics](https://github.com/shabeliuk/ng-lynx/blob/main/docs/native/biometrics.md).

Apache-2.0.
