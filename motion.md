# Motion on Lynx with Angular — research and demo plan

Research started 2026-12-16. This file is the report: what the three families of
techniques are, what each one needs from the engine, what we expect to work on
ng-lynx, and (filled in as the demos ran) what actually did on the iOS simulator and
the Android emulator. The runnable demos live in [`examples/motion`](examples/motion).

Families, as asked:

1. **Lynx based** — the techniques in the Lynx guide
   ([Animation](https://lynxjs.org/guide/styling/animation.html)) and its example
   sources (`lynx-family/lynx-examples/examples/animation`), plus Lynx's own
   motion pieces (`@lynx-js/motion`, `<animax-view>`).
2. **Angular based** — the techniques in Angular's guide
   ([CSS animations](https://angular.dev/guide/animations/css),
   [Enter and leave](https://angular.dev/guide/animations),
   [Migration](https://angular.dev/guide/animations/migration),
   [Route transitions](https://angular.dev/guide/routing/route-transition-animations),
   and the legacy `@angular/animations` pages).
3. **Other** — SVG animation (SMIL, CSS-on-SVG, line drawing, morphing) and the
   motion-design techniques used by modern web apps, games and motion clips
   (springs, FLIP, particles, sprite sheets, parallax, timelines, Lottie, ...).

Results table: see [Results](#results) at the end.

---

## 0. How motion works on Lynx (the ground rules)

Lynx has two threads. Angular (ng-lynx) runs on the **Background Thread (BG)**; the
element tree, layout and the native views are on the **Main Thread (MT)**. That
decides which technique is cheap:

| Driver | Where it runs | Per-frame cost | Use for |
| --- | --- | --- | --- |
| CSS `transition` / `@keyframes` from a stylesheet | native animator (engine) | none in JS | almost everything declarative |
| `element.animate(keyframes, options)` | native animator | none in JS | keyframes decided at runtime |
| MT worklet loop (`lynxAnimate`, `lynxTween`, own `setTimeout` loop) + `setStyleProperty` | Main Thread JS | one JS call + flush per frame | springs, physics, gesture-coupled motion, anything computed |
| BG signal ticking (`setInterval` + `[style.x]` binding) | Background Thread JS → ops → MT | a full cross-thread round trip per frame | only slow or coarse things (counters, typewriter) |
| `<svg content>` regenerated per frame | BG or MT string → native SVG re-parse | re-parse + redraw of the whole SVG | small procedural vector art |

Facts from this repo's own earlier work that matter for motion (docs/13, 29, 33):

- Styles must come from **stylesheet classes**; `@keyframes` are parsed by Lynx's
  CSS engine at build time. No runtime CSS injection, no component `styles`.
- `[class.x]` and `[style.prop]` bindings work. But **a CSS custom property set
  inline (`[style]` / `style="--i: 1"`) is dropped on a device** (works in the web
  preview only). Custom properties declared in a stylesheet and switched by class
  do work.
- A change to any `[style.x]` binding rewrites the element's whole inline style,
  so it undoes what a worklet set on the same element.
- `@angular/animations` (the legacy trigger DSL) is DOM/WAAPI-bound and is not
  supported; Angular's new `animate.enter` / `animate.leave` compile but are inert,
  because Angular enables them only where `document.documentElement.getAnimations`
  exists. ng-lynx ships `lynxEnter` / `lynxLeave` as the equivalent.
- `requestAnimationFrame` never fires in the web preview's hidden Main-Thread
  iframe, so ng-lynx's helpers use `setTimeout` frames.

## 1. Lynx-based techniques

### 1.1 What the guide and its examples show

The guide has three sections, each backed by a runnable source in
`lynx-family/lynx-examples/examples/animation/src/*` (read in full):

| Source | Technique | Exact content |
| --- | --- | --- |
| `transition_animation` | CSS `transition` on class toggle | five toggles: `transform 3s ease` (translate+rotate+scale), `color 3s ease` on text, `opacity 3s ease, background-color 3s ease`, `width 3s ease, height 3s ease` (layout), `border-color 3s ease, border-width 3s ease` |
| `transition_toggle` | accordion | `max-height` from `14px` to an estimated `200px`, `transition: max-height 2s linear`; chevron `transform 0.5s` to `rotate(180deg)`; header `background-color 0.5s` |
| `transition_variable` | transition driven by **CSS variables** | `.button_scene_bright { --bg-color; --color }` vs `.button_scene_dark`, `transition: all 0.3s` on `background-color: var(--bg-color)` and text `color: var(--color)` |
| `keyframe_animation` | `@keyframes` on every animatable group | `transform-ani` (translate+rotate+scale, 3 stops), `text-color-ani`, `opa-color-ani` (opacity + background-color), `layout` (width/height), `b-m-p-ani` (border width/colour); all `3s ease infinite alternate` |
| `keyframe_rotate` | rotating gradient border | an oversize child with four `linear-gradient` quadrants spinning `rotate 4s linear infinite` behind an inset white panel that pulses `opacityChange 3s infinite alternate`; parent `overflow: hidden` + `clip-radius` |
| `keyframe_spring` | spring as **pre-sampled keyframes** | ~60 percentage stops of `scale()` sampled from a damped spring, `4s linear forwards`, retriggered by toggling the class |
| `animate` | JS `animate()` from the BG | `lynx.getElementById('view1').animate([...5 frames of translate+rotate, per-frame animation-timing-function...], { name, duration: 5000, iterations: Infinity, easing: 'linear' })` |
| `animate_mt` | `animate()` on the Main Thread | the same keyframes on `event.currentTarget.animate(...)` inside a `main-thread:bindtap` |

### 1.2 The reference surface

- **`transition`**: `transition-property`, `-duration`, `-delay`,
  `-timing-function`, shorthand with comma lists. Events `transitionstart`,
  `transitionend`, `transitioncancel`.
- **`animation`**: `animation-name`, `-duration`, `-timing-function`, `-delay`,
  `-iteration-count` (`infinite`), `-direction` (`normal | reverse | alternate |
  alternate-reverse`), `-fill-mode` (`none | forwards | backwards | both`),
  `-play-state` (`running | paused`). Comma-separated lists run animations in
  parallel. Events `animationstart`, `animationiteration`, `animationend`,
  `animationcancel`.
- **Animatable properties** (per the `@keyframes` reference): `left right top
  bottom width height min-/max-width min-/max-height`, `opacity`,
  `background-color`, `color`, `border-*-color`, `transform`, `transform-origin`,
  `padding-*`, `margin-*`, `border-*-width`, `flex-basis`, `flex-grow`, `filter`.
  A property that can't be interpolated is dropped from the animation. Missing
  `from`/`to` stops take the element's current value.
- **Timing functions** named in the docs: `linear`, `ease`, `ease-in`,
  `ease-out`, `ease-in-out`, `cubic-bezier()`. `steps()` is not mentioned —
  tested in the demo.
- **`animate(keyframes, options)`**: keyframes as an array or a `'0%'`-keyed
  object, each frame may carry `animation-timing-function`; options `duration`,
  `delay`, `iterations` (`Infinity`), `direction`, `easing`, `fill`, `name`,
  `play-state`. Returns an object with `play()`, `pause()`, `cancel()`. The
  later of an `animate()` and a CSS animation wins. A `name` can't be retriggered
  back to back.
- **Platform notes**: iOS applies keyframe transforms through `CATransform3D`;
  Android applies them on the View directly and says transform "may have issues
  on some devices".

### 1.3 Lynx's own motion libraries

- **`@lynx-js/motion`** (0.0.9, `lynx-examples/examples/motion`): a port of
  Motion (framer-motion's engine) that runs on the **Main Thread**: `animate(el,
  { scale, rotate }, { ease, duration, repeat, repeatType })`, springs
  (`type: 'spring', stiffness, damping`), `motionValue`, `mapValue`,
  `transformValue`, `styleEffect`, `stagger`. Its element adapter expects a
  ReactLynx `MainThread.Element` (an object with `.element` = the raw PAPI
  element) and its hooks import `@lynx-js/react`, so using it from ng-lynx needs a
  small adapter — tried in the demo.
- **`<animax-view>`** (`lynx-examples/examples/animax`): Lynx's Lottie-compatible
  player (`src`/`json`, `autoplay`, `loop`, `speed`, `progress`, events `ready`,
  `firstframe`, `update`, `completion`, methods `play/pause/seek/playSegment`). It
  is a native component: it exists only where the host app bundles it — checked
  against Explorer in the demo.

### 1.4 What ng-lynx adds on top

`lynxEnter` / `lynxLeave` (class-based enter/leave, waits for `animationend`),
`lynxAnimate` and `lynxTween` (MT tweens), `MainThreadElement.animate()`,
`LynxObject.getElementById(id).animate()`, `[lynxGesture]` and `'main thread'`
inline functions (docs/11, 32, 33).

## 2. Angular-based techniques

Angular 20.2+ deprecated `@angular/animations` and moved to **native CSS** plus two
compiler features, `animate.enter` and `animate.leave`. Everything in the CSS guide
is ordinary CSS bound with Angular class/style bindings, so most of it maps to Lynx
directly. What each example needs and the expectation on Lynx:

| Angular example | Needs | Expectation on ng-lynx |
| --- | --- | --- |
| Reusable `@keyframes` + class | `@keyframes`, class binding | works |
| Open/close (`[class.open]`, transition on height/opacity/background/color) | `transition-property` list | works |
| Timing longhands / shorthands | animation-/transition- longhands | works |
| Auto height via `grid-template-rows: 0fr → 1fr` | animating a grid track | **doubtful** (not in Lynx's animatable list); fallback `max-height` (the Lynx accordion trick) or measure-then-animate `height` |
| `calc-size()` / `interpolate-size` | new CSS | not in Lynx |
| Insert with `animate.enter="enter-animation"` | Angular's animation runtime (`getAnimations`) | inert → use `lynxEnter` |
| Remove with `animate.leave="deleting"` + `@starting-style` | same + `@starting-style` | inert; `@starting-style` not in Lynx → `lynxLeave` + an enter keyframe |
| `[animate.enter]="sig()"`, `[animate.leave]="sig()"` | same | inert → `[lynxEnter]`/`[lynxLeave]` bindings |
| Leave of a child before its parent | same | compare with `lynxLeave` |
| `(animate.leave)="fn($event)"` + `event.animationComplete()` | same | does Angular call it at all? tested |
| Increment/decrement: add class imperatively, remove on `animationend` | `classList` + `addEventListener` | ng-lynx way: signal class + `(animationend)` |
| Disable with `.no-animation { animation: none !important }` | `!important` | tested |
| Stagger with `style="--index: {{ $index }}"` + `transition-delay: calc(200ms * var(--index))` | inline custom properties, `calc()` in delay, `@starting-style` | inline vars **dropped on device** → `[style.animation-delay]` per item |
| Parallel: `animation: rotate 3s, fade-in 2s` | multi-animation | works |
| Reorder with `@for (track item)` + `animate.leave` | | moves don't animate on web either; FLIP demo |
| Programmatic: `Element.getAnimations()` → pause/play/reverse | WAAPI | no `getAnimations`; use the handle from `animate()` |
| Route transitions: `withViewTransitions()` / `document.startViewTransition` | View Transitions API | absent; build screen transitions from `lynxEnter`/`lynxLeave` |
| Legacy `trigger/state/transition/query/stagger/group` | `@angular/animations` + DOM renderer | not supported; tried for the record |
| Animation callbacks (`animationstart`, ... `transitioncancel`) | events | Lynx fires them; `(animationend)` etc. bind directly |

## 3. Other techniques: SVG and modern motion design

### 3.1 SVG animation on the web

- **SMIL** elements inside the SVG: `<set attributeName to begin>`, `<animate
  attributeName from to values dur repeatCount fill="freeze" keyTimes keySplines
  calcMode>`, `<animateTransform type="rotate|scale|translate" from="0 cx cy"
  to="360 cx cy">`, `<animateMotion path rotate="auto">` / `<mpath>`.
- **CSS on SVG**: `@keyframes` on SVG elements with `transform-box: fill-box`
  and `transform-origin`.
- **Line drawing**: `stroke-dasharray` = path length, `stroke-dashoffset` from
  length to 0 (or `pathLength="1"`).
- **Path morphing**: interpolate the numbers of two `d` strings with the same
  command structure.

On Lynx, `<svg>` is **one native view rendered from `content` or `src`** (no DOM
per shape, no CSS cascade into it, iOS ignores `<style>` blocks). So:

| SVG technique | On Lynx |
| --- | --- |
| SMIL | depends on the native SVG renderer — tested (expected: static first frame) |
| CSS keyframes on inner shapes | impossible (shapes aren't elements) |
| Animate the whole `<svg>` view (transform, opacity) | works — it's a view |
| **Layered SVG**: one `<svg>` per part, parts positioned and animated as views | works — the cut-out-animation method for cartoons |
| Line draw / morph / progress ring | regenerate `content` per frame (MT or BG) — cost measured |

### 3.2 Modern motion-design techniques

| Technique | How it works | Lynx mapping |
| --- | --- | --- |
| Spring physics (framer-motion, react-spring) | integrate `x'' = -k(x-target) - c·x'` per frame; interruptible | MT worklet loop; or pre-sampled keyframes (Lynx spring example); or `@lynx-js/motion` |
| FLIP | measure First, apply Last, invert with transform, animate to identity | measure with `boundingClientRect`, then `animate()` the inverse transform |
| Stagger / choreography timelines (GSAP) | many tweens offset in time, labelled sequence | `animation-delay` per item; a small timeline (signals + delays) for scenes |
| Particles / confetti | many small bodies simulated per frame | N views moved by one MT loop, or N keyframe animations with random params |
| Sprite sheet | `steps(n)` timing jumping a strip | `steps()` if supported; else MT frame swapping |
| Parallax | layers move at different rates with scroll | MT `scroll` worklet setting `transform` per layer |
| Scroll-driven animation | `animation-timeline: scroll()` | not in Lynx → MT scroll worklet |
| Gesture-driven (drag, swipe cards) | follow finger, release with velocity into a spring | `[lynxGesture]` / MT touch + spring |
| View Transitions / shared element | snapshot old/new, crossfade | manual: overlay + `animate()` between rects |
| Lottie / Rive | vector animation exported from AE / Rive editor | `<animax-view>` where the host has it |
| Canvas / WebGL (three.js) | draw every frame | outside this demo (see `examples/threejs-*`) |
| Typewriter, counters, morphing numbers | text changes over time | BG signals (coarse) |
| Squash and stretch, anticipation, follow-through (the 12 principles) | keyframe shaping | keyframes with `transform-origin` |

## 4. The demo app

`examples/motion` — one app, a home screen of categories, each demo on its own
screen (screens switch with a `lynxEnter`/`lynxLeave` slide, itself a technique):

- **Lynx** (`L*`): every example from section 1.1 replicated, a property/timing
  matrix (direction, fill-mode, iteration, delay, play-state, `steps()`,
  `cubic-bezier`), event log, `animate()` from BG and MT with
  play/pause/cancel, `lynxEnter`/`lynxLeave`, MT tweens and gesture springs,
  `@lynx-js/motion`, `<animax-view>`.
- **Angular** (`A*`): every example from section 2 replicated as written where
  possible, each with a "works on Lynx?" note and the ng-lynx alternative next to
  it.
- **Other** (`O*`): SVG SMIL probe, layered SVG, line drawing, morphing, progress
  ring, springs, FLIP, particles, sprite `steps()`, parallax, swipe cards.
- **Showcase** (`S*`): complex pieces combining techniques — a short cartoon clip
  with a scene timeline, an interactive onboarding/parallax scene, and an
  animated product card.

---

## Results

Filled in from the runs on the iOS simulator (Explorer 4.2, JavaScriptCore) and the
Android emulator (Explorer 4.2, PrimJS). See the per-demo notes in
`examples/motion/README.md`.

_(in progress)_
