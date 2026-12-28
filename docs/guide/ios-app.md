# Build an iOS app

Turn an ng-lynx app, your own or one of the [examples](../../examples), into an app on the iOS
simulator or your iPhone.

[Lynx Explorer](../start/getting-started.md) is enough to try screens. You need your own app when you use a
native package ([biometrics](../native/biometrics.md), [secure storage](../native/secure-storage.md),
[canvas](../native/canvas.md)), or want your own name and icon.

The native app is [`packages/device-tests/ios-host`](../../packages/device-tests/ios-host): an Xcode project
that opens your `main.lynx.bundle`. It's built with [Sparkling](https://tiktok.github.io/sparkling/) on Lynx
4.0.3 and runs on iOS 15 or later. Its script, `ios-app.mjs`, does the whole build.

## Once per Mac

- Xcode 16 or later, with an iOS simulator.
- Node 22.12 or later.
- Ruby 3.3 for CocoaPods: `brew install ruby@3.3`.

## An example from this repository

```bash
git clone https://github.com/shabeliuk/ng-lynx.git
```

```bash
cd ng-lynx && pnpm install
```

```bash
(cd packages/device-tests/ios-host && PATH="/opt/homebrew/opt/ruby@3.3/bin:$PATH" bundle install)
```

Boot a simulator (`open -a Simulator`), then build any example into the app:

```bash
node packages/device-tests/ios-host/ios-app.mjs --app examples/device-security --release
```

The first build takes several minutes, later ones much less. The app holds one example at a time: run the
command again with another `--app` to switch. Some examples need a server or a key to do everything, as
their READMEs say ([GenUI](../../examples/genui/README.md), [canvas](../../examples/canvas/README.md)).

## Your own project

Your app needs a `lynx.config` with an entry named `main`, as `npm create ng-lynx` makes it.

1. Copy the native app into your project as `ios/`, from a fresh clone of this repository:

   ```bash
   git clone --depth 1 https://github.com/shabeliuk/ng-lynx.git /tmp/ng-lynx
   ```

   ```bash
   cp -R /tmp/ng-lynx/packages/device-tests/ios-host ios
   ```

2. Add the router pod's package, and any native packages you use. CocoaPods finds them among your
   `package.json`'s own dependencies:

   ```bash
   npm install sparkling-navigation@~2.1.0-rc.36
   ```

3. Install CocoaPods into `ios/vendor`:

   ```bash
   (cd ios && PATH="/opt/homebrew/opt/ruby@3.3/bin:$PATH" bundle install)
   ```

4. Build, install and launch:

   ```bash
   node ios/ios-app.mjs --release
   ```

Commit `ios/`. Its own `.gitignore` leaves out the build output and your signing team.

## While you work

Leave out `--release` to load the app from your dev server, so a change to your code needs no native build:

```bash
npm run dev
```

```bash
node ios/ios-app.mjs
```

In this repository that's `node packages/device-tests/ios-host/ios-app.mjs --app examples/<name>`. A dev
server on another port than 3000 needs `--port`.

The app doesn't reload by itself. After a change, reopen it without rebuilding:

```bash
SIMCTL_CHILD_SPARKLING_DEV_SERVER_PORT=3000 xcrun simctl launch --terminate-running-process booted dev.angularlynx.planner
```

A native change (a new native package, an `Info.plist` entry) needs `ios-app.mjs` again.

Opened from the home screen, the app uses the bundle that was built into it.

| Option | |
| --- | --- |
| `--app <dir>` | The app to build. Default: the folder `ios/` is in |
| `--release` | The bundle inside the app, no dev server, no developer tools |
| `--device` | A connected iPhone instead of the simulator |
| `--port <number>` | Your dev server's port. Default 3000 |
| `--simulator <udid>` | Which booted simulator, when there are several |

## On your iPhone

```bash
node ios/ios-app.mjs --device --release
```

The first time:

1. Connect the phone, unlock it, and tap "Trust This Computer".
2. Turn on Settings → Privacy & Security → **Developer Mode**.
3. Add your Apple ID in Xcode → Settings → Accounts. A free account works; its apps expire after 7 days, so
   run the command again to reinstall.
4. On the first launch, trust the developer in Settings → General → VPN & Device Management.

Without `--release`, the phone loads from your Mac's dev server, so both must be on the same Wi-Fi. If the
app can't reach it, allow it in Settings → Privacy & Security → Local Network.

**Signing.** The script takes your team from `IOS_TEAM_ID`, a team picked in Xcode, the one it saved
before, or the first account in Xcode, and saves it in `ios/Signing.local.xcconfig`, which is gitignored.
It also turns on a git filter (`ios/.gitattributes`) that keeps a team Xcode writes into the project out of
your commits. The bundle ID gets your team ID as a suffix, because Apple lets only one team register an ID.
`IOS_BUNDLE_ID_SUFFIX` picks another suffix, or none when it is empty. `IOS_DEVICE` picks a phone by name or
UDID.

A free Apple ID can register only a few devices and three apps per phone. If Apple says the team has reached
its maximum, add a second Apple ID and set `IOS_TEAM_ID` to its team.

## Make it yours

The project still carries the GenUI example's name. Open `ios/SparklingGo.xcworkspace` in Xcode and change,
in both the `SparklingGo` and `SparklingGoInHouse` targets:

| What | Where |
| --- | --- |
| Bundle ID | Build Settings → Product Bundle Identifier. Keep `$(PLANNER_BUNDLE_ID_SUFFIX)` at the end |
| Name under the icon | Build Settings → Bundle Display Name (`Retirement Planner`) |
| Icon | `SparklingGo/SparklingGo/Assets.xcassets` → AppIcon |
| Why the app uses Face ID and the local network | `ios/Info.plist` |

`Info.plist` also lets the app make plain `http` requests, which the dev server needs. Tighten it before you
ship.

**To the App Store:** in Xcode, choose the `SparklingGo` scheme (no developer tools) and Product → Archive,
after one `--release` build has put your bundle inside. This needs a paid Apple Developer account. We haven't
submitted an app built this way.

## Problems

| You see | Do this |
| --- | --- |
| `bundle: command not found`, or a Ruby version error | `brew install ruby@3.3`, then the `bundle install` step |
| CocoaPods complains about encoding when you run it yourself | `export LANG=en_US.UTF-8` |
| "No dev server at …" | Start `npm run dev`, pass `--port`, or use `--release` |
| A native package answers `unavailable` | It must be a dependency in your `package.json`, not only installed. Run the script again |
| "This device has reached the maximum number of installed apps" | Delete another app you installed with the same free Apple ID |

For Android, the repository has a matching host app, [`android-host`](../../packages/device-tests/android-host),
used by the [device tests](../contributing/device-testing.md).
