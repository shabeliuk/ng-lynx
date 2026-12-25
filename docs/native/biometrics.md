# Biometrics: `ng-lynx-biometrics`

Asks the person to confirm who they are with Face ID, Touch ID or a fingerprint. It's a package of
its own, because it brings native code: an app that doesn't use it doesn't link it, and isn't asked
by the App Store why it does.

| | iOS | Android |
| --- | --- | --- |
| Built on | `LAContext` (LocalAuthentication) | AndroidX `BiometricPrompt` 1.1, strong (Class 3) biometrics only |
| From | iOS 12 in the podspec; built for 15 | Android 6 (API 23) in the Gradle file |
| Tested | simulator and a real iPhone, Lynx 4.0.3 ([below](#what-has-been-run)) | emulator, Android 15, Lynx 4.0.3 and 4.2.0 ([below](#what-has-been-run)) |

**It needs ng-lynx 1.4 or later** (up to 1.3.0 the build plugin didn't link it, and the app stopped
at startup) **and a host app of your own**, on Lynx 4.0 or later (Autolink came with it). Lynx Explorer and
the web preview have no such module: there `availability()` says `unavailable`, and `authenticate()`
rejects with that code.

> **A "yes" protects nothing by itself.** It tells your code that the phone's owner is there, and
> your code decides what to show. Someone who can change the app can skip the question. For a secret,
> such as a token, use [Secure storage](secure-storage.md#behind-biometrics): there the system itself
> holds the value back until the check.

## Set up

```bash
npm install ng-lynx-biometrics
```

Install it in the package that holds the host app: Autolink looks at the direct entries of
`node_modules`, from the host project's folder up, for packages with a `lynx.lib.json`. Under pnpm
only what a package lists itself is there.

**iOS.** The host uses the `cocoapods-lynx-library` plugin:

```ruby
plugin 'cocoapods-lynx-library'

target 'MyApp' do
  use_lynx_library!
  # …
end
```

Run `pod install`. The log says `Installing NgLynxBiometrics`, and the generated
`LynxGeneratedLibraryRegistry.m` has a line for it. Then say why you want Face ID, in `Info.plist`:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Unlocks your notes.</string>
```

iOS shows that text once, when it asks whether the app may use Face ID. Without it `availability()`
says `unavailable`, and `authenticate()` names the missing key.

**Android.** The host uses Autolink's two Gradle plugins, in the version of its Lynx:

```kotlin
// settings.gradle.kts
plugins { id("org.lynxsdk.lynx.library-settings") version "4.3.0" }

// build.gradle.kts, the root one
plugins {
  id("com.android.application") version "8.9.2" apply false
  id("com.android.library") version "8.9.2" apply false // the linked packages are libraries
  id("org.lynxsdk.lynx.library-build") version "4.3.0"
}
```

`LynxEnv.init()` then registers what was linked; the app's code names nothing. The package brings the
`USE_BIOMETRIC` permission, which is granted without asking.
[`packages/device-tests/android-host`](../../packages/device-tests/android-host) is a whole host this
small. Three things about yours:

- The activity that shows the page has to be a `FragmentActivity`, such as `AppCompatActivity`.
  `BiometricPrompt` can't show in another kind, and `authenticate()` says so.
- The package compiles against Lynx 4.0.3. For another version set `lynxVersion` in the host's
  `gradle.properties`.
- "Duplicate class kotlin…" in the build isn't this package: Lynx's log, image and HTTP services ask
  for an older Kotlin than AppCompat does. `implementation(platform("org.jetbrains.kotlin:kotlin-bom:1.8.22"))`
  in the app settles on one.

## Ask

```ts
import { Component, inject, signal } from '@angular/core';
import { BiometricsError, LynxBiometrics } from 'ng-lynx-biometrics';

export class NotesComponent {
  private readonly biometrics = inject(LynxBiometrics);
  readonly unlocked = signal(false);
  readonly problem = signal('');

  async unlock(): Promise<void> {
    try {
      await this.biometrics.authenticate({ reason: 'Unlock your notes' });
      this.unlocked.set(true);
    } catch (error) {
      if (error instanceof BiometricsError && error.code === 'canceled') return;
      this.problem.set(String(error));
    }
  }
}
```

| Option | |
| --- | --- |
| `reason` | Required. Touch ID, the passcode screen and Android's prompt show it. Face ID doesn't |
| `allowDeviceCredential` | Let the person use the passcode, PIN or pattern instead. Default `false` |
| `title` | Android only. Default: the app's name |
| `cancelLabel` | The button that closes the prompt. Default: the system's. Not shown on Android with `allowDeviceCredential` |

It rejects with a `BiometricsError`. Decide on its `code`; the message comes from the platform, in
the phone's language.

| `code` | What happened | What to do |
| --- | --- | --- |
| `canceled` | The person closed the prompt, or the app left the screen | nothing; leave the button there |
| `failed` | Not recognised in the tries the system allows, or something else (see the message) | offer another way in |
| `busy` | A prompt is already open | nothing |
| `notEnrolled` | No face, finger or passcode is set up | offer another way in |
| `lockout` | Too many wrong tries | ask again with `allowDeviceCredential: true` |
| `denied` | iOS: Face ID is off for this app | point to Settings |
| `unavailable` | No sensor, or no native module | offer another way in |

One wrong face or finger is not a `failed`: the platform keeps its prompt open for another try.
An empty `reason` rejects with a `TypeError`, before anything is shown.

## What the phone can do

```ts
const { type, status, deviceCredential } = await this.biometrics.availability();
```

It never prompts and never rejects.

- `type`: `faceID`, `touchID` or `opticID` on Apple's devices; `fingerprint`, `face` or `iris` on
  Android; `none`. Android only says which sensors a phone has, not which one it will use, so a
  phone with several is reported as `fingerprint`.
- `status`: `ready`, `notEnrolled`, `lockout`, `denied` or `unavailable`. Android doesn't report a
  lockout beforehand: there it's `ready`, and `authenticate()` rejects with `lockout`.
- `deviceCredential`: whether a passcode, PIN or pattern is set.

The answer changes while the person is in Settings, so ask again when the app comes back
([`lynxForeground()`](app-events.md)) instead of keeping the first one.

## Test it

```ts
import { provideLynxNativeModules } from 'ng-lynx';
import { renderLynxComponent } from 'ng-lynx/testing';
import { fakeBiometrics } from 'ng-lynx-biometrics/testing';

const phone = fakeBiometrics(); // Face ID and a passcode, always recognised
const fixture = await renderLynxComponent(NotesComponent, {
  providers: [provideLynxNativeModules({ ...phone.modules })],
});

phone.answerNext('canceled');
await fixture.fire(fixture.getByText('Unlock'), 'tap');
```

`fakeBiometrics({ status: 'notEnrolled' })` starts from another phone, `setAvailability()` changes
it later, and `prompts` lists every prompt with its options. The same provider in a development
build lets you work on the screen in Explorer or the web preview.

On the iOS simulator, **Features → Face ID** enrols a face and sends a matching or a wrong one. From
a script:

```bash
xcrun simctl spawn booted notifyutil -s com.apple.BiometricKit.enrollmentChanged 1
xcrun simctl spawn booted notifyutil -p com.apple.BiometricKit.enrollmentChanged
xcrun simctl spawn booted notifyutil -p com.apple.BiometricKit_Sim.pearl.match    # or .nomatch
```

An Android emulator has a fingerprint sensor too. Set a PIN, enrol a finger in Settings, and send it
touches; a number you didn't enrol is a wrong finger:

```bash
adb emu finger touch 1
```

## What has been run

**iOS.** [`examples/device-security`](../../examples/device-security) in the genui example's host app
([`examples/genui/ios`](../../examples/genui/ios)), Lynx 4.0.3, iPhone 17 Pro simulator on iOS 26.5,
2026-12-23:

| | Result |
| --- | --- |
| No face enrolled | `notEnrolled`, from both methods |
| A matching face | resolves |
| A wrong face, then Cancel | iOS offers another try; then `canceled` |
| Leaving the app with the prompt open | `canceled`, and the next prompt works |
| A second prompt while one is open | `busy`; the first still resolves |
| `allowDeviceCredential`, no face enrolled | the passcode screen, with the `reason`. A passcode was not entered |
| No `NSFaceIDUsageDescription` | `unavailable`, naming the key |

On an iPhone 14 Pro (iOS 27.2.1, Lynx 4.0.3, 2026-12-24), with a page that calls the package in the same
host app: `availability()` says `faceID` and `ready`, iOS asks once whether the app may use Face ID, the
face resolves the prompt, with `allowDeviceCredential` too, a second prompt is `busy`, and Cancel after a
face it couldn't see is `canceled`.

In Lynx Explorer 4.2, which has no such module, the same example answers `unavailable` to both
(`flows/example-biometrics.yaml`).

**Android.** The same example in [`packages/device-tests/android-host`](../../packages/device-tests/android-host),
on an Android 15 emulator with a fingerprint sensor, Lynx 4.2.0 and 4.0.3, 2026-12-23. A script does it
([Native packages on Android](../contributing/device-testing.md#native-packages-on-android)):

| | Result |
| --- | --- |
| No finger, no PIN | `notEnrolled`, from both methods |
| A PIN, no finger | `notEnrolled`; with `allowDeviceCredential` the PIN resolves it |
| The enrolled finger | resolves |
| A wrong finger, then Cancel | the prompt stays open for another try; then `canceled` |
| Back, or leaving the app, with the prompt open | `canceled`, and the next prompt works |
| A second prompt while one is open | `busy`; the first still resolves |
| Another page opened over it | the prompt closes, and the new page's prompt works |
| Too many wrong fingers | `lockout`; then `allowDeviceCredential` and the PIN resolve |

Not run: a real Android phone, Touch ID, face unlock on Android, Android below 15, and on iOS
`lockout` and `denied`. The package's tests check that both native
halves use the module name, methods and codes the JavaScript knows.

## Writing a package like this one

`lynx.lib.json` at the package's root tells Autolink where the native code is. On iOS it finds the
class by the text `@LynxNativeModule("Name")` right before an `@interface` or `@implementation`, so
the class has to be Objective-C. On Android, Lynx's annotation processor finds
`@LynxNativeModule(name = "Name")`.

The service injects `LYNX_NATIVE_MODULES` ([Native modules](native-modules.md)) instead of calling
`injectNativeModule()`, which warns about a missing module: here that's an answer, not a mistake.
Build the package with `ngc` in partial mode; the ng-lynx plugin links it
([Build integration](../contributing/build-integration.md)).
