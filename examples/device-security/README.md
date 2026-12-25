# Device security

Ask for a face or a finger, and keep a token where only this phone can read it: the Keychain on iOS, the Keystore on
Android.

<img src="../../docs/images/examples/device-security-biometrics.jpg" width="240" alt="The biometrics tab: the fingerprint sensor is ready, and the last prompt was confirmed">
<img src="../../docs/images/examples/device-security-storage.jpg" width="240" alt="The storage tab: a token read back after a fingerprint">

**Use it for:** unlocking an app, confirming a payment, keeping people signed in without keeping their password.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx --filter ng-lynx-biometrics --filter ng-lynx-secure-storage build
cd examples/device-security
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=storage`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Biometrics | What the phone has, a prompt, the passcode as a way out, and every way it can end | [`biometrics.component.ts`](src/biometrics.component.ts) |
| Secure storage | A value that is encrypted, and one that opens only for a face or a finger | [`storage.component.ts`](src/storage.component.ts) |

**In Lynx Explorer both tabs say `unavailable`.** The two features are native code, in the packages
[`ng-lynx-biometrics`](../../packages/ng-lynx-biometrics) and
[`ng-lynx-secure-storage`](../../packages/ng-lynx-secure-storage), and need an app that links them. The
repository has two: the [genui example's iOS app](../genui/README.md) and a small
[Android host](../../docs/contributing/device-testing.md#native-packages-on-android), where these pictures come from.

**Read more:** [Biometrics](../../docs/native/biometrics.md), [Secure storage](../../docs/native/secure-storage.md), [Native modules](../../docs/native/native-modules.md).
