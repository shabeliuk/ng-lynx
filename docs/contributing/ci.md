# CI & publishing

Three GitHub Actions workflows, all under `.github/workflows/`.

## `DO_NOT_TRACK=1` — set at workflow level in all three

Since `@lynx-js/genui` 0.4.0 widened its `@openuidev/lang-core` range to
`^0.2.11`, that package resolves to 0.2.18, which ships a `postinstall` that
reports pseudonymous install telemetry to PostHog — a salted project id,
OpenUI/Node/OS/package-manager metadata, and the IP PostHog observes. (0.2.9,
the version pinned before, has no `postinstall` at all.)

The workflows therefore set `DO_NOT_TRACK: '1'` at the **workflow** level, so
every job's `pnpm install` inherits it. Verified rather than assumed: the
opt-out predicate in the shipped bundle is

```js
function isTruthyEnv(value) { return value === '1' || value?.toLowerCase() === 'true'; }
function isTelemetryDisabled(env) {
  return isTruthyEnv(env?.['OPENUI_TELEMETRY_DISABLED']) || isTruthyEnv(env?.['DO_NOT_TRACK']);
}
```

and running the postinstall with `DO_NOT_TRACK=1` while instrumenting
`http.request` / `https.request` / `fetch` produced **no outbound calls**.
`OPENUI_TELEMETRY_DISABLED=1` is the vendor-specific equivalent;
`DO_NOT_TRACK` is preferred because it is the cross-vendor convention.

Workflow-level `env` merges with (rather than replaces) the step-level `env`
blocks already in use, such as `NODE_AUTH_TOKEN` in `release.yml`.

> **Local installs are not covered.** This only sets the variable inside CI. A
> contributor running `pnpm install` on their own machine still triggers the
> postinstall unless they export `DO_NOT_TRACK=1` themselves.

## `ci.yml` — on every push to `main` and every PR

Five jobs:

### `verify` — build + typecheck + the full harness suite, with coverage

**Node 22 only**, on the pinned Angular (21):

```
pnpm install --frozen-lockfile
pnpm --filter ng-lynx build       # tsc -b + ngc partial + schematics
pnpm --filter ng-lynx typecheck   # tsc -p tsconfig.json (whole program)
pnpm --filter ng-lynx-device-tests check:coverage  # nothing missing from the device app (41)
pnpm --filter ng-lynx coverage --check  # every verify:* harness, and nothing left unrun
```

`verify:all` (`packages/ng-lynx/verify/run-all.mjs`) runs every
`verify:*` script sequentially and fails on the first red one, printing that
harness's own assertion output. Env knobs: `VERIFY_ONLY=a,b`, `VERIFY_SKIP=a,b`,
`VERIFY_LIST=1`.

**Coverage.** CI runs them through `coverage --check` (`verify/coverage-report.mjs`), which
records with V8 what each harness ran and compares it with every function, method and accessor
in the sources. A new one that no harness runs fails the job, and so does an entry of
`verify/coverage-exempt.json` that has started running. It says a function ran, not that
anything about it was asserted, and the mock engine only does what we believe the engine
does: behaviour that depends on the engine belongs in the device app's `selfcheck` screen too
([Device testing](device-testing.md)).

**The element snapshot.** `verify:elements-surface` compares what every typed element's inputs
and outputs send to the native side with `verify/elements-surface.json`. After a deliberate
change, `UPDATE_SURFACE=true pnpm --filter ng-lynx verify:elements-surface` rewrites it, and the
diff is what to review.

Because the harnesses compile components through Angular's **JIT** compiler in
Node, this job is the **JIT** half of the "AOT/JIT" matrix. The `examples` job
is the **AOT** half.

**Why not Node 20.** `verify:i18n`, `verify:lazy-chunks`, `verify:asset-url-build` and
`verify:schematics` each run a real `rspeedy build` for the `web` target, and on Node 20 that fails
with `WebAssembly.Module(): … Unknown heap type -14`: Rspack's toolchain needs
WasmGC, which Node 20's V8 doesn't have, on any patch and with any flag. So
`engines.node` is `>=22.12.0` everywhere, the floor rspeedy declares above 20.

### `android-host` — the native packages' Android code

Builds [`packages/device-tests/android-host`](../../packages/device-tests/android-host), with
`ng-lynx-biometrics`, `ng-lynx-secure-storage` and `ng-lynx-canvas` linked by Autolink, on Lynx 4.0.3 (the oldest the native packages take that we run)
and 4.3.0. It compiles only: running it takes an emulator
([Device testing](device-testing.md#native-packages-on-android)). The iOS code isn't compiled on CI.

### `examples` — real AOT builds (compile + package smoke test)

Builds the examples with `rspeedy` (AOT/ngtsc by default), among them `worklet` and `shop`
(main-thread modules), `styling` (Sass, Tailwind, `@media`), `forms` (the themed controls),
`device-security` (an Angular library from another package, which the linker has to reach),
and `genui` with its unit tests. This catches template/AOT/config regressions the mock
harnesses can't (a broken `@Component`, a bad `lynx.config.ts`, a missing typed
element). `router` / `i18n` / `lazy-chunks` aren't in this list because the
verify suite already builds them (the last two run real `rspeedy build`s inside
their harnesses).

**Where's the ES2019 parse gate?** It's `verify:lazy-chunks`, inside the
`verify` job — not a per-example step here. Lynx's PrimJS engine is ~ES2019
([level 3](verifying.md#level-3--es2019-parse-gate-catches-primjs-issues-locally)),
and `verify:lazy-chunks` acorn-parses (at `ecmaVersion: 2019`) the async chunk a
real `rspeedy build` emits as plain JS. That's the artifact the gate can
actually read: a production `build` packages the dual-thread bundles into a
`.lynx.bundle`/`.web.bundle` **TASM container** (a binary header with JS islands
interleaved between binary sections), which acorn can't parse directly —
confirmed by inspection. The standalone
[`es2019-gate.mjs`](../../packages/ng-lynx/verify/es2019-gate.mjs) is a
**local dev-time** helper only: it reads `dist/.rspeedy/main/*.js`, the
un-packaged intermediates that only `rspeedy dev` leaves behind, so it's handy
after a `dev` run but is deliberately **not** in CI (which runs `build`).

### `angular-compat` — the cross-Angular-version leg

ng-lynx ships **partial-Ivy** declarations linked at app-build time, so it
targets its whole `@angular >=21 <23` peer range rather than one version. The `verify`
job runs on the pinned Angular 21, and this job re-pins the workspace to **Angular 22**
and re-runs the suite:

```
node scripts/set-angular-version.mjs <major>   # rewrites the overrides in pnpm-workspace.yaml
pnpm install --no-frozen-lockfile
pnpm --filter ng-lynx build
pnpm --filter ng-lynx typecheck
pnpm --filter ng-lynx verify:all
```

[`scripts/set-angular-version.mjs`](../../scripts/set-angular-version.mjs) rewrites
the `overrides:` block in `pnpm-workspace.yaml` to pin the whole Angular toolchain (framework +
`@angular/compiler-cli` + `@ngtools/webpack`, and TypeScript, which 22 needs at 6.0)
to the given major.

The upper bound is on purpose. ng-lynx uses Angular's private bootstrap API
(`ɵinternalCreateApplication` and friends), so a new major can break it at runtime
with a clean build: Angular 22 did, crashing every app with NG0210 until
`provideLynx()` supplied `DOCUMENT`. Add a major here before widening the range.

### `consumer` — what a user gets

[`scripts/verify-consumer.mjs`](../../scripts/verify-consumer.mjs), on Angular 21 and
22: packs the tarball, scaffolds every `create-ng-lynx` template outside the
workspace, `npm install`s and builds them, builds a static asset import, and runs
the Vitest quick start from [Testing](../guide/testing.md). Nothing else covers the
published package's layout: the harnesses alias `ng-lynx` to its source.

## `device-tests.yml` — weekly, on a real engine

Runs the [automated flows](device-testing.md#automated-flows) every Monday at 04:00 UTC and on demand,
on Angular 21 and 22, in the pinned Lynx Explorer: the Android emulator on `ubuntu-latest` and the iOS
simulator on the `xcode-27` image with Xcode 27.2. Maestro's iOS driver never started on `macos-15`. Every job uploads its screenshots, report and engine log, whether it passed or not.

- **One failed flow fails the run, and stops it.** A flow must pass every time, so there are no retries.
  The failing job stops at that flow, the other Android jobs are cancelled (`fail-fast: true`), and
  every `run.mjs` checks the run's jobs once a minute and stops when one has failed (hence
  `actions: read`). The run ends as failed, not cancelled, so its failure email still comes.
- **One start is repeated: Maestro's iOS driver.** On a cold GitHub Mac it has taken over three minutes to
  come up. `run.mjs` waits five, and if Maestro still gives up before any flow ran, starts it once more
  and says so in the run's summary. No flow is run twice.
- **Not on pull requests.** A run takes minutes of emulator time and can fail for reasons outside the
  change. GitHub only runs a schedule from the default branch, so nothing runs on the schedule until this file
  is on `main`.
- **The Android emulator is 320x640 at 160 dpi.** That's the generic device
  android-emulator-runner creates without a `profile`. `run.mjs` sets the same size on a local
  emulator, but not the rest of it: [screenshots](device-testing.md#automated-flows) are compared only
  where the status bar is as tall as this one's, and a clean checkout has none of your `.env.local` files.
- **It's x86_64, and Explorer's Android build (4.2 and 4.3) is thinner there:** no SVG, markdown or advanced-text
  libraries. `run.mjs` skips the `drawing` flow on it ([Device testing](device-testing.md#the-android-emulator-on-ci-is-x86_64)).
- **The emulator renders in the guest (`-gpu guest`).** With the default host-side rendering
  (`swiftshader_indirect`) the emulator process itself crashed about a second after `example-gallery`'s list
  first rendered, every run (`adb emu kill` found nothing on its port, and neither the device log nor the
  kernel's said why), and every later flow failed. More memory (4 GB) and turning Vulkan off didn't help; a
  throwaway bisect showed the gallery crashes it alone, and that guest rendering and Android 34 don't.
  Guest rendering also keeps the screenshot baselines. It costs time: a shard takes 11 to 14 minutes
  instead of about 9. A failed job uploads the emulator's kernel log (`emulator-kernel-…`) and its crash
  dumps (`emulator-crash-…`), and prints the runner's memory and any out-of-memory kill.
- **A system dialog can cover the app.** On two runners "Pixel Launcher isn't responding" came up at the
  start and stayed, so every flow of the job failed waiting for its first screen. On CI `run.mjs` sets
  `hide_error_dialogs` and closes any dialog already showing.
- **iOS runs Angular 21 and then 22 inside one job.** `xcode-27` is a preview image with few runners:
  two jobs asking at once left one never given a runner ("not acquired by Runner of type hosted"), and
  even queued one behind the other (`max-parallel: 1`) the second job's request failed the same way.
  One job asks for one runner. Angular 22 runs only when 21 passed: one failed flow fails the run
  ([Device testing](device-testing.md#automated-flows)). The artifacts are one upload, `device-tests-ios`, with `ios-angular-21` and
  `ios-angular-22` folders. The cost is a longer job and that a runner failure loses both versions
  together. Each version's step has taken 47 to 66 minutes, so `run.mjs` gets 90 minutes for its flows
  (`--timeout 90`, 60 by default) and the job 220: a slow runner shouldn't fail a run that would pass.
- **The iOS job uses Microsoft's build of Java 17, the Android jobs Temurin.** The Mac image has no Java for
  `setup-java` to use, so it downloads one, and Temurin comes through Adoptium's API. With that offline (2026-12-24)
  the job failed in 16 seconds and stopped the run. Android's image has Temurin on it.
- **Android is split.** Each Angular version runs as three jobs, `--shard 1/3` to `3/3`, since one run of
  every flow nears the 45 minute limit.
- **iOS only runs by hand while the repository is private.** macOS minutes count ten times on a private
  repository, and a scheduled matrix would use up the free allowance within days. On a public repository
  they're free, and the job joins the schedule by itself.

## `release.yml` — publish to npm with provenance

Triggers when a **GitHub Release is published**, plus a manual `workflow_dispatch`
dry run that runs `npm publish --dry-run` and uploads nothing. It builds, typechecks
and runs the harnesses, checks the tag against every package's version, picks the
dist-tag, then publishes `ng-lynx`, `create-ng-lynx`, `ng-lynx-biometrics`,
`ng-lynx-secure-storage` and `ng-lynx-canvas`. A version that's already on npm is skipped: a new package's first
version is published by hand, as trusted publishing needs the package to exist, and a run that failed halfway
can be run again.

```
npm publish --provenance --access public --tag <rc|latest>
```

- **Trusted publishing.** npm logs in with the workflow's OIDC identity
  (`permissions: id-token: write`), so no npm token is stored in the repo. Set it up
  once per package on npmjs.com: **Settings → Trusted publishing → GitHub Actions**,
  repository `shabeliuk/ng-lynx`, workflow `release.yml`. It needs npm 11.5.1 or
  later, which the workflow installs (Node 22 ships npm 10). An `NPM_TOKEN` secret, if
  set, is used only when a package has no trusted publisher yet.
- **Provenance** (`--provenance`) publishes a signed link from each package back to
  this run and commit. `publishConfig` in `package.json` also sets
  `provenance: true` and `access: public`.
- **Dist-tag.** A prerelease version (`0.1.0-rc.0`) goes out under its own tag
  (`rc`), so `npm install ng-lynx` keeps giving the latest stable release. Any other
  version goes out as `latest`.
- A **version guard** fails the run if the release tag (`v0.1.0-rc.0`) doesn't match
  every `package.json` version, so a mistagged release can't publish.

The published tarball (`npm pack --dry-run`) is the `files` allowlist only — the
`dist` folders, the schematics' compiled code and schemas, `bin`,
`forms-theme.css`, `LICENSE`, `README.md` — about 320 kB, no source maps or verify
harnesses. `prepack` builds first, so a manual `npm pack` can't ship a stale `dist`.

## Status

All three run on GitHub's runners. Releases up to 1.5.0 are on npm.
