# Motion lab

An ng-lynx app that tries every animation technique we could find for Lynx and
Angular, one screen per topic, each case labelled with what it did on iOS and
Android: **works**, **partly**, or **not on Lynx**. The research behind it, and
what to use for what, is in [`RESEARCH.md`](RESEARCH.md), next to this README.

<img src="../../docs/images/examples/motion.jpg" width="240" alt="The home screen: a list of animation topics, each with a small preview">

**Use it for:** choosing how to animate something, and copying a case that already works on both platforms.

Four families:

- **Lynx**: Lynx's animation guide and its examples, `animate()`, events,
  `lynxEnter`/`lynxLeave`, Main-Thread tweens, `@lynx-js/motion` and the
  `<animax-view>` Lottie player.
- **Angular**: Angular's CSS animation guide as written, next to the ng-lynx way
  where the original doesn't run on Lynx.
- **Other**: SVG (layered, procedural), springs, FLIP, particles, sprites,
  parallax, swipe cards, loaders.
- **Showcase**: a cartoon clip with a scrubbable timeline, a parallax onboarding,
  and a product card full of micro-interactions.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/motion
npm run dev
```

Open the printed `main.lynx.bundle` URL in Lynx Explorer. Add `?screen=<id>` (for
example `?screen=s-cartoon`) to open one screen directly; Explorer passes the
query to the app.

**Device test.** `packages/device-tests/flows/example-motion.yaml` opens every
screen from the home list, taps Back, and checks the animation events, the
`@lynx-js/motion` spring and AnimaX's `ready`. Measured 2026-12-17: Lynx Explorer
4.2 on the iOS simulator 7 min 19 s, on the Android emulator (CI's 320x640
screen) 18 min 28 s; the genui app (Lynx 4.0.3) on the iOS simulator, through
`test:iphone`'s XCUITest, 91 s. Most of the Maestro time goes on waiting for the
home screen to keep still before each tap, which it never does (the logo
orbits): on Android about 20 s a tap. Back returns to the card it left, so no
step scrolls far.

## Build options it relies on

In [`lynx.config.ts`](lynx.config.ts):

- `mainThreadModules`: the plain helper files that `'main thread'` functions
  import (easing, page-scroll lock, SVG shapes, the showcase timeline). A helper
  left out of this list reaches the Main Thread as a stub and throws.
- `nativeElements: ['animax-view']`: without it ng-lynx renders the AnimaX tag as
  a plain `<view>`. The host app also has to ship AnimaX: Lynx Explorer does, and
  so does the `genui` example's iOS app (see its README, "Engine version").
- `enableCSSSelector`, `enableCSSInheritance`, `enableNewGesture`.

`public/animax/spin.json` is a hand-written Lottie served next to the bundle for
the AnimaX `src` case.

## Screens and results

Tested on the iOS simulator (iPhone 17 Pro) and the Android emulator (API 35), Lynx
Explorer 4.2. Counts are demo cases. Each case's note on screen says what was
seen.

### Lynx

| Screen | Title | works | partly | no | Source |
| --- | --- | --- | --- | --- | --- |
| `l-transition` | CSS transitions | 9 | 0 | 0 | [transition.component.ts](src/lynx/transition.component.ts) |
| `l-accordion` | Accordion | 2 | 0 | 0 | [accordion.component.ts](src/lynx/accordion.component.ts) |
| `l-keyframes` | @keyframes | 12 | 2 | 1 | [keyframes.component.ts](src/lynx/keyframes.component.ts) |
| `l-rotate-border` | Rotating border | 2 | 0 | 0 | [rotate-border.component.ts](src/lynx/rotate-border.component.ts) |
| `l-spring-kf` | Keyframe spring | 2 | 0 | 0 | [spring-kf.component.ts](src/lynx/spring-kf.component.ts) |
| `l-timing` | Timing matrix | 5 | 1 | 0 | [timing.component.ts](src/lynx/timing.component.ts) |
| `l-events` | Animation events | 3 | 0 | 0 | [events.component.ts](src/lynx/events.component.ts) |
| `l-animate` | animate() API | 4 | 1 | 0 | [animate.component.ts](src/lynx/animate.component.ts) |
| `l-enter-leave` | lynxEnter / lynxLeave | 4 | 0 | 0 | [enter-leave.component.ts](src/lynx/enter-leave.component.ts) |
| `l-mt-tween` | Main-thread tweens | 4 | 0 | 0 | [mt-tween.component.ts](src/lynx/mt-tween.component.ts) |
| `l-motion` | @lynx-js/motion | 4 | 0 | 0 | [motion-lib.component.ts](src/lynx/motion-lib.component.ts) |
| `l-animax` | &lt;animax-view&gt; | 4 | 1 | 0 | [animax.component.ts](src/lynx/animax.component.ts) |

### Angular

| Screen | Title | works | partly | no | Source |
| --- | --- | --- | --- | --- | --- |
| `a-open-close` | Open / close | 5 | 0 | 0 | [open-close.component.ts](src/angular/open-close.component.ts) |
| `a-auto-height` | Auto height | 2 | 0 | 1 | [auto-height.component.ts](src/angular/auto-height.component.ts) |
| `a-enter-leave` | animate.enter / leave | 2 | 1 | 5 | [enter-leave.component.ts](src/angular/enter-leave.component.ts) |
| `a-incdec` | Increment / decrement | 1 | 0 | 1 | [incdec.component.ts](src/angular/incdec.component.ts) |
| `a-stagger` | Stagger & parallel | 2 | 1 | 2 | [stagger.component.ts](src/angular/stagger.component.ts) |
| `a-reorder` | Reorder list | 2 | 0 | 0 | [reorder.component.ts](src/angular/reorder.component.ts) |
| `a-programmatic` | Programmatic control | 1 | 0 | 1 | [programmatic.component.ts](src/angular/programmatic.component.ts) |
| `a-route` | Route transitions | 2 | 0 | 0 | [route.component.ts](src/angular/route.component.ts) |

### Other

| Screen | Title | works | partly | no | Source |
| --- | --- | --- | --- | --- | --- |
| `o-svg-layers` | Layered SVG | 4 | 0 | 0 | [svg-layers.component.ts](src/other/svg-layers.component.ts) |
| `o-svg-procedural` | Procedural SVG | 4 | 0 | 0 | [svg-procedural.component.ts](src/other/svg-procedural.component.ts) |
| `o-spring` | Spring physics | 3 | 0 | 0 | [spring.component.ts](src/other/spring.component.ts) |
| `o-flip` | FLIP | 1 | 0 | 0 | [flip.component.ts](src/other/flip.component.ts) |
| `o-particles` | Particles | 3 | 0 | 0 | [particles.component.ts](src/other/particles.component.ts) |
| `o-sprite` | Sprites & text | 4 | 1 | 2 | [sprite.component.ts](src/other/sprite.component.ts) |
| `o-parallax` | Parallax | 1 | 0 | 0 | [parallax.component.ts](src/other/parallax.component.ts) |
| `o-swipe` | Swipe cards | 1 | 0 | 0 | [swipe.component.ts](src/other/swipe.component.ts) |
| `o-loaders` | Loaders | 4 | 0 | 0 | [loaders.component.ts](src/other/loaders.component.ts) |

### Showcase

| Screen | Title | works | partly | no | Source |
| --- | --- | --- | --- | --- | --- |
| `s-cartoon` | Cartoon clip | 1 | 0 | 0 | [cartoon.component.ts](src/showcase/cartoon.component.ts) |
| `s-onboarding` | Onboarding | 1 | 0 | 0 | [onboarding.component.ts](src/showcase/onboarding.component.ts) |
| `s-product` | Product card | 1 | 0 | 0 | [product.component.ts](src/showcase/product.component.ts) |

**Total: 121 cases, 100 work, 8 partly, 13 not on Lynx.** SVG SMIL had its own screen
until its 8 samples were measured: none moves on Lynx, so the screen was removed and
the result is kept in [RESEARCH.md](RESEARCH.md#3-other-techniques-results).
