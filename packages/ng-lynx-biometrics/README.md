# ng-lynx-biometrics

Face ID, Touch ID and fingerprint for [ng-lynx](https://github.com/shabeliuk/ng-lynx) apps: an
Angular service, with the iOS and Android code it needs.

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

**It needs ng-lynx 1.4 or later and a host app of your own** on Lynx 4.0 or later. Lynx Explorer and the web preview have
no biometrics module; there the service answers `unavailable` and nothing breaks.

**Status:** iOS is tested on the simulator, not yet on a real iPhone. **The Android code has not
been compiled or run yet.**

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
