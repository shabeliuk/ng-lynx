# Secure storage: `ng-lynx-secure-storage`

Keeps tokens and other small secrets on the phone after the app closes, encrypted. A value can also
be put behind Face ID, Touch ID or a fingerprint: then the system hands it over only after the
check. It's a package of its own, like [Biometrics](biometrics.md), and doesn't need that one.

| | iOS | Android |
| --- | --- | --- |
| Values are in | the Keychain | files sealed with AES-256-GCM by a key in the Android Keystore |
| Behind biometrics | an access rule on the Keychain item (`.biometryCurrentSet`) | a Keystore key that needs a strong (Class 3) biometric for each use |
| From | iOS 12 in the podspec; built for 15 | Android 6 (API 23) in the Gradle file |
| Tested | simulator and a real iPhone, Lynx 4.0.3 ([below](#what-has-been-run)) | emulator, Android 15, Lynx 4.0.3 and 4.2.0 ([below](#what-has-been-run)) |

**It needs ng-lynx 1.4 or later and a host app of your own**, on Lynx 4.0 or later. Lynx Explorer and
the web preview have no such module: there every method rejects with `unavailable`. It never falls
back to a store that isn't encrypted, or that forgets, without telling you.

## Set up

```bash
npm install ng-lynx-secure-storage
```

Autolink links it as it does [the biometrics package](biometrics.md#set-up): the same Podfile and
Gradle lines, and the same rule that the activity has to be a `FragmentActivity`, here only for
values behind biometrics. Those also need `NSFaceIDUsageDescription` in `Info.plist` on iOS. Without
it `setItem()` rejects with `unavailable` and names the key.

## Store and read

```ts
import { inject } from '@angular/core';
import { LynxSecureStorage } from 'ng-lynx-secure-storage';

private readonly storage = inject(LynxSecureStorage);

await this.storage.setItem('session', { user: 'u1', refreshToken });
const session = await this.storage.getItem<Session>('session'); // or null
await this.storage.hasItem('session'); // true
await this.storage.removeItem('session');
await this.storage.clear(); // everything this service stored, and nothing else
```

Values are stored as JSON, so what comes back is a copy, and a `Date` comes back as text. A value
JSON has no text for, such as `undefined`, rejects with a `TypeError`; so does an empty key.

It's for secrets, not for data: each call goes to another process and through encryption. Keep a list
of a thousand things elsewhere.

## Behind biometrics

```ts
await this.storage.setItem('refreshToken', token, { requireBiometrics: true });

// Later. The prompt comes first:
const token = await this.storage.getItem<string>('refreshToken', { reason: 'Sign in' });
```

Storing asks nothing; each read asks. `hasItem()`, `removeItem()` and `clear()` never ask, so
`hasItem()` can decide whether to show "Sign in with Face ID" at all. A later `setItem()` without the
option takes the protection away.

| Option of `getItem()` | |
| --- | --- |
| `reason` | Why the app asks. Required for a value behind biometrics: without it `getItem()` rejects with a `TypeError`. Touch ID and Android's prompt show it; Face ID doesn't |
| `title` | Android only. Default: the app's name |
| `cancelLabel` | The button that closes the prompt. Default: the system's |

**A new face or finger ends these values for good**, and so does turning the passcode off. Someone who
learned the passcode can't add their own finger and read them. `getItem()` then resolves `null`, as if
nothing was stored, so sign the person in again. The passcode never opens a value: that would undo this.

## When it fails

It rejects with a `SecureStorageError`. Decide on its `code`; the message comes from the platform.

| `code` | What happened | What to do |
| --- | --- | --- |
| `unavailable` | No native module. With `requireBiometrics`: no sensor, or no `NSFaceIDUsageDescription` | store without `requireBiometrics`, or sign in each time |
| `failed` | The platform's store reported something else (see the message) | sign the person in again |
| `canceled` | The person closed the prompt, or the app left the screen | nothing; leave the button there |
| `busy` | A prompt is already open | nothing |
| `notEnrolled` | No face, finger or passcode is set up | store without `requireBiometrics`, or sign in each time |
| `lockout` | Too many wrong tries. The value is still there | ask again later, or sign in |
| `denied` | iOS: Face ID is off for this app | point to Settings |

All but the first two only happen to values behind biometrics.

## What to know

- **This phone only.** iOS restores the values from a backup only to the same phone, and those behind
  biometrics not at all. Android keeps them out of its backups.
- **After the first unlock.** iOS gives out a plain value once the phone has been unlocked after it
  started, so an app woken in the background can read it. One behind biometrics needs the phone unlocked.
- **iOS keeps the values when the app is deleted.** Installed again, the app finds them. Android
  deletes them.
- **The app's own code can read plain values,** and any value it has just been given. It protects
  against other apps and against someone with the phone, not against a changed app that waits for
  the person to confirm.

## Test it

```ts
import { provideLynxNativeModules } from 'ng-lynx';
import { renderLynxComponent } from 'ng-lynx/testing';
import { fakeSecureStorage } from 'ng-lynx-secure-storage/testing';

const phone = fakeSecureStorage();
const fixture = await renderLynxComponent(LoginComponent, {
  providers: [provideLynxNativeModules({ ...phone.modules })],
});

phone.answerNext('canceled'); // the next prompt
phone.setBiometrics('notEnrolled'); // from now on
phone.enrolAnother(); // the values behind biometrics are gone
```

`items` is what's stored now and `prompts` every prompt with its options. The fake keeps values in
memory, unencrypted. Next to `fakeBiometrics()`, spread both: `{ ...a.modules, ...b.modules }`.

Sending faces and fingers to a simulator or emulator is in [Biometrics](biometrics.md#test-it).

## What has been run

[`examples/device-security`](../../examples/device-security), 2026-12-23, in the same two host apps as
[the biometrics example](biometrics.md#what-has-been-run): iPhone 17 Pro simulator on iOS 26.5 with
Lynx 4.0.3, and an Android 15 emulator with Lynx 4.2.0 and 4.0.3, by a script
([Native packages on Android](../contributing/device-testing.md#native-packages-on-android)).

| | iOS | Android |
| --- | --- | --- |
| A plain value, also after a restart | comes back | comes back |
| Behind biometrics with nothing enrolled | `notEnrolled`, nothing stored | the same |
| Behind biometrics: storing | asks nothing | asks nothing |
| Reading it, also after a restart | the right face opens it | the right finger opens it |
| A wrong one, then Cancel | `canceled`, the value stays | the same |
| Two reads at once | the first resolves, the second is `busy` | the same |
| Too many wrong tries | not run | `lockout`, the value stays |
| Another finger enrolled | not run | the value is gone, a plain one stays, a new one works |
| Removing | asks nothing | asks nothing |

**A simulator doesn't enforce the Keychain's access rule**, so there this shows only that the app asks
and answers rightly. An iPhone 14 Pro (iOS 27.2.1, Lynx 4.0.3, 2026-12-24) does enforce it, with a page
that calls the package in the same host app:

| | A real iPhone |
| --- | --- |
| A plain value, also after a restart | comes back |
| Behind biometrics: storing, `hasItem()`, removing | ask nothing |
| Reading it, also after a restart | Face ID opens it |
| Two reads at once | the first resolves, the second is `busy` |
| A face it can't see, then Cancel | `canceled`, the value stays |
| Reading it from the Keychain directly, with no prompt allowed | iOS refuses (`errSecInteractionNotAllowed`); a plain value comes back |

Not run: a new face ending the value on iOS, a real Android phone, Touch ID, Android below 15, and on
iOS `lockout` and `denied`. In Lynx Explorer 4.2 the example answers `unavailable`
(`flows/example-secure-storage.yaml`).
