# Performance lab

What do two threads change? This app keeps itself busy on purpose and counts every frame the screen
draws, with the work on Lynx's Background Thread, where ng-lynx runs Angular, or on the UI thread, where
a one-thread app has to run it. The same screen, as an ordinary Angular web page, is in [`web/`](web).

**In short:** with the app busy for 200 ms twice a second, ng-lynx keeps drawing 60 frames a second. The same
work on one thread freezes the screen for about 215 ms each time, in Lynx and in the web page alike.

![Two balls move along two tracks. The top one, in ng-lynx, never stops. The bottom one, with the same work on the UI thread, freezes twice a second.](../../docs/images/two-threads.gif)

**Use it for:** deciding with numbers instead of promises, and measuring on the phones your users have.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/performance
npm run dev
```

Open the printed URL in Lynx Explorer. Pick where the work runs and how long it takes, then watch the
ball, and drag the card. With 200 ms of work on the UI thread, both freeze twice a second. On the
Background Thread neither notices.

Production builds only for numbers: `npm run dev` serves a development build.

## Measure it

```bash
node bench.mjs --platform ios --simulator <udid>       # or --platform android
```

It builds both apps for production, opens the ng-lynx one in Lynx Explorer and the web page in the
device's browser, has each run everything five times, and prints the medians. `--rounds 1` is a quick
look, `--only burn` runs the cases whose name starts that way, and `--out file.json` keeps every frame.

For a phone, `node bench.mjs --serve` prints links that work on your Wi-Fi, and shows the results as they
arrive.

Close what else is running first. A simulator shares the Mac's processor, and a test run in another
window is enough to spoil the numbers.

## What is measured

The ball moves in `requestAnimationFrame` on the thread that draws, and each call notes the time since the
last one. For three seconds per case, that gives the frames drawn per second, the longest gap (how long
the screen stood still at worst), and the share of a 60 Hz screen's frames that never came.

| Case | The work |
| --- | --- |
| `idle` | None. What the device can do |
| `burn-50`, `-100`, `-200` | Busy for exactly that many milliseconds, twice a second: the same on every engine, however fast |
| `feed` | Parses 1 MB of JSON (20,000 trades), groups and sorts it, and updates 20 rows, twice a second |
| `rows-20`, `rows-100` | New values in 20 or 100 rows, ten times a second. Almost no logic: this is Angular's and the renderer's own cost |
| `rows-100-lazy` | The same 100 rows in a `<list>` with `*lynxLazyFor`, which builds only the ones on screen and a few around them (ng-lynx only) |
| `mount-…` | A list of 1,000 or 10,000 rows appears at once, with `@for` or with `*lynxLazyFor` |
| `ping` | A call from the Background Thread to the UI thread, and its answer |

`/background` and `/ui` say which thread does the work. The rows always render through Angular, so in the
ng-lynx app that part is on the Background Thread in both.

Three things keep it fair:

- **One implementation.** The work, the state and the suite are the same files for all of them, in
  [`src/shared`](src/shared). The web page adds only a template and its own way to count frames.
- **The web page is a good one:** the same signals, `OnPush` components, zoneless, compiled ahead of time.
- **The ball is moved by JavaScript in both.** A browser runs CSS animations and scrolling outside the
  page's thread, so those can stay smooth while the page is stuck. Touch handlers, JavaScript animations
  and anything that changes the page can't.

## Results

They are in [Performance](../../docs/guide/performance.md#two-threads-measured), with what they do and don't
show. `node chart.mjs results.json` draws that page's chart from a run's `--out` file. The animation above
is a screen recording of `node bench.mjs --only burn-200`: the same two seconds of the ball's cycle, once with
the work on each thread.
