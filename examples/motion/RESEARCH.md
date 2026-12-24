# Motion on Lynx with Angular — research and demo plan

Research started 2026-12-16. This file is the report: what the three families of
techniques are, what each one needs from the engine, what we expect to work on
ng-lynx, and (filled in as the demos ran) what actually did on the iOS simulator and
the Android emulator. The runnable demos live in this folder, [`examples/motion`](.).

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

Facts from this repo's own earlier work that matter for motion
([Styling](../../docs/guide/styling.md), [Platform APIs](../../docs/native/platform-apis.md),
[Animations](../../docs/main-thread/animations.md)):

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
  element), which ng-lynx's `MainThreadElement` matches; its hooks import
  `@lynx-js/react`, so those stay out of reach — tried in the demo.
- **`<animax-view>`** (`lynx-examples/examples/animax`): Lynx's Lottie-compatible
  player (`src`/`json`, `autoplay`, `loop`, `speed`, `progress`, events `ready`,
  `firstframe`, `update`, `completion`, methods `play/pause/seek/playSegment`). It
  is a native component: it exists only where the host app bundles it — checked
  against Explorer in the demo.

### 1.4 What ng-lynx adds on top

`lynxEnter` / `lynxLeave` (class-based enter/leave, waits for `animationend`),
`lynxAnimate` and `lynxTween` (MT tweens), `MainThreadElement.animate()`,
`LynxObject.getElementById(id).animate()`, `[lynxGesture]` and `'main thread'`
inline functions ([Worklets](../../docs/main-thread/worklets.md),
[Gestures](../../docs/main-thread/gestures.md),
[Animations](../../docs/main-thread/animations.md)).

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
| SMIL | not supported: each sample draws its first frame and stays there (measured, see Results) |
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
- **Other** (`O*`): layered SVG, line drawing, morphing, progress
  ring, springs, FLIP, particles, sprite `steps()`, parallax, swipe cards.
- **Showcase** (`S*`): complex pieces combining techniques — a short cartoon clip
  with a scene timeline, an interactive onboarding/parallax scene, and an
  animated product card.

---

## Results

Run on the iOS simulator (iPhone 17 Pro, Lynx Explorer 4.2, JavaScriptCore) and the
Android emulator (Pixel, API 35, Lynx Explorer 4.2, PrimJS), 2026-12-16. Every demo
case carries its verdict on screen (**works**, **partly**, **not on Lynx**); the
per-screen list is in [`examples/motion/README.md`](README.md).

**121 cases: 100 work, 8 work partly, 13 don't.** The 13 are mostly the parts of
Angular's guide that need the browser (5 of them Angular `animate.*` forms), each
shown next to the ng-lynx way that does work. SVG SMIL is not counted: its screen
was removed once it was measured (below).

### What to reach for

| You want | Use | Verified |
| --- | --- | --- |
| A state change (open/close, selected, theme) | CSS `transition` on a class or `[style.x]` binding | iOS + Android |
| A loop, a one-shot effect, a cartoon cycle | `@keyframes` in a stylesheet, switched by class | iOS + Android |
| Keyframes decided at runtime (fly-to-cart arc, like burst) | `LynxObject.getElementById(id).animate()` from the BG, or `ctx.element.animate()` on the MT | iOS + Android |
| Enter/leave of `@if` / `@for` items, screen transitions | `lynxEnter` / `lynxLeave` | iOS + Android |
| Springs, drag, flick, physics, gesture-linked parallax | a `'main thread'` loop writing `setStyleProperty` (or `lynxTween`) | iOS + Android |
| A scene with a timeline (play, pause, scrub) | one MT clock evaluating keyed tracks per frame (`showcase/timeline.ts`) | iOS + Android |
| Spring maths without writing it | `@lynx-js/motion/mini` `animate(callback, to, { type: 'spring' })` | iOS + Android |
| Motion's API on an element (springs, keyframes on repeat) | `@lynx-js/motion` `animate(ref.current, …)` from a `'main thread'` handler | iOS + Android |
| Designer-made vector animation | `<animax-view>` (Lottie JSON), with `nativeElements: ['animax-view']` | iOS + Android |
| Vector art that moves | layered `<svg>` views animated as views, or regenerated `content` from the MT | iOS + Android |
| A ticking or stepped animation | hold-stop keyframes, or a signal on a timer with a short transition | iOS + Android |

### 1. Lynx-based: results

- **Transitions**: transform, text colour, opacity + background, width/height,
  border colour and width, a CSS-variable switch by class, `[style.transition]`
  and `[style.transform]` bindings, a `transition-delay` chain and a reversal
  half-way all work.
- **Keyframes**: every property in Lynx's animatable list animates, **except**:
  - `filter` (`blur`, `grayscale`) renders statically but doesn't animate.
  - `perspective(Npx)` inside a keyframed `transform` freezes the animation. Plain
    `rotateX`/`rotateY` with the `perspective` *property* on the element works.
  - `border-radius` doesn't animate.
- **Timing**:
  - In CSS, `ease` (keyword, longhand or its `cubic-bezier`) runs exactly like
    `linear` on both platforms. Other cubic-beziers, `ease-in`/`-out`/`-in-out`,
    `step-start` and `step-end` work.
  - `steps(n)` runs as `linear`, in CSS and in `animate()`. Workaround: hold-stop
    keyframes (a stop at each step and another just before the next, linear
    timing), verified on both platforms for a sprite strip and a caret.
  - A `steps(60)` clock hand glides at about 6°/s (measured from frames).
  - A three-stop `step-end` opacity blink never turns off (Android).
  - Direction, fill-mode, iteration count, delay and shorthand-vs-longhands all
    behave as specified.
- **Events**: `animationstart`, `-iteration`, `-end`, `-cancel` and
  `transitionstart`, `-end`, `-cancel` all fire on both platforms. The animation
  name and type arrive in `event.detail` (`animation_name`, `animation_type`),
  which is where ng-lynx's `LynxAnimationEvent` now types them.
- **`animate()`**: from the BG with pause/play/cancel; on the MT on
  `ctx.element`; `%`-keyed keyframes with `fill: 'both'`; and over a running CSS
  animation (it wins, and the CSS one resumes afterwards). Unlike CSS,
  `options.easing: 'ease'` is a real curve.
- **Lynx's spring-as-keyframes, accordion, rotating border**: all work.
- **`lynxEnter` / `lynxLeave`**: work. The leaving element stays in layout while
  its animation plays, so don't FLIP its siblings on removal; collapse its
  `height` and `margin` in the leave keyframes instead.
- **`@lynx-js/motion` 0.0.9**:
  - Its sources are plain `'main thread'` functions, so the ng-lynx build compiles
    them as they are. Its React peer dependency is only for hooks, which a demo
    that doesn't import them never pulls in.
  - **`/mini` works as it is**: a spring into a callback, `onComplete` included.
  - **The full `animate(element, …)` takes an ng-lynx element.** Motion spots a
    Main-Thread element by an `element` field holding the native element.
    ng-lynx's `MainThreadElement` used to keep it private, so Motion animated the
    handle as a plain object and resolved in about 15 ms with nothing moving.
    It now exposes it, as ReactLynx's `MainThread.Element` does, and
    `animate(ref.current, { x: 200 }, { type: 'spring' })` springs on both
    platforms.
  - A selector string springs the element too. It used to raise a
    `FiberGetComputedStyleByKey` error; it no longer does.
  - Keyframes on repeat (`{ scale: [1, 1.3, 1], rotate: [0, 90, 0] }`,
    `repeat: Infinity`) loop, and the controls' `stop()` holds the pose reached.
- **`<animax-view>`**:
  - Lynx Explorer ships AnimaX on both platforms. It works once the tag is listed
    in the plugin's `nativeElements`; without that, ng-lynx renders a plain
    `<view>` with nothing drawn. A dev build now warns, naming the option.
  - An app of your own has to ship AnimaX itself. The `genui` example's iOS app
    does, since 2026-12-17: Lynx 4.0.3 pods, the `AnimaX` pod, and Lynx's
    bridge vendored from its 4.1.0 tag (XElement ships it only from 4.2). The
    whole AnimaX screen works there on a real iPhone, as in Explorer. A 3.9
    engine can't take the `AnimaX` pod at all.
  - Verified: inline `json`, a `src` URL, `speed`, `auto-reverse`, and
    play/pause/resume/stop/seek/playSegment through `invoke()`. Events `ready`,
    `start`, `cancel`, `completion`, `update` and `error` fire.
  - `getDuration` answers `{ data }` in milliseconds, `getCurrentFrame` the frame
    itself, `isAnimating` `{ data: boolean }`. `error` carries `{ code, msg }`.
    `objectfit` changed nothing. Same on both platforms.
  - ng-lynx types all of it: `LynxAnimaxView` for the template, and
    `asLynxElement<'animax-view'>` for `invoke()`.
  - `loop` overrides `loop-count`.
  - On iOS, `loop-count="2"` fires no `repeat` event, and a seek after
    `completion` reports success but doesn't redraw.
  - The official sample's CDN didn't resolve from the test network; the demo
    serves its own Lottie files instead.

### 2. Angular-based: results

| Angular guide example | As written | What works instead |
| --- | --- | --- |
| Open/close with class bindings and transitions | works | — |
| Auto height with `grid-template-rows: 0fr → 1fr` | doesn't animate | `max-height`, or measure then transition `height` |
| `animate.enter` / `animate.leave` (static and bound) | inert: no animation, element removed at once | `lynxEnter` / `lynxLeave` |
| `(animate.leave)="fn($event)"` | never called | `lynxLeave` |
| Leave of a child before its parent | partly | `lynxLeave` on the child |
| Increment/decrement with `classList` + `addEventListener` | no (BG has no DOM) | signal class + `(animationend)` |
| Disable with `.no-animation { … !important }` | partly: Lynx ignores `!important` | declare the override later in the stylesheet |
| Stagger with an inline `--index` and `calc()` delays | no stagger | `[style.animation-delay]` per item |
| Parallel animations | works | — |
| Reorder a `@for` list | works with FLIP | FLIP on add; keyframed collapse on remove |
| `getAnimations()` and control | not on the BG | the handle `animate()` returns |
| Route transitions (View Transitions) | n/a | `lynxEnter`/`lynxLeave` for shared-axis screens; a hero that transitions `left/top/width/height` from the tile's place |

### 3. Other techniques: results

- **SVG SMIL is not supported.** Lynx draws an `<svg>` as one native picture from
  its `content`, and its renderer ignores SMIL. Eight samples were measured on iOS
  and Android, and none moved: `<set>`, `<animate>` (`repeatCount`, `fill="freeze"`,
  `values` + `keyTimes` + `keySplines`), `<animateTransform type="rotate">`,
  `<animateMotion>` along a path, and `stroke-dashoffset` and fill colour driven
  by SMIL. Each draws its first frame and stays there. The motion lab had a screen
  for them; it was removed so the demo doesn't show pictures that never move. Use layered SVG or rewrite `content` per
  frame (procedural SVG) instead.
- **SVG fills**: an `hsl()` fill inside `<svg content>` draws grey; convert to hex.
  CSS `hsl()` on elements is fine.
- **Layered SVG** (one `<svg>` per part, animated as views): windmill, sun with
  rays, drifting clouds and a balloon, and a picture swap all work. This is the
  cut-out method the cartoon uses.
- **Procedural SVG** (progress ring, line draw, morph, bars) works by rewriting
  `content` from a Main-Thread loop, with its helpers listed in `mainThreadModules`.
- **Springs, FLIP, particles, parallax, swipe cards, loaders**: all work. The
  springs, parallax, swipe and particles run on the Main Thread. FLIP computes
  each tile's old and new cell from its grid index (Lynx's `layoutchange`
  positions can't be trusted, see below) and plays the inverse with `animate()`.
- **Sprites and text**: see Timing above for `steps()`. The hold-stop strip, a
  signal-ticked clock, count-up and letter wave work. The typewriter types but its
  `step-end` caret never blinks; a hold-stop caret does.

### 4. Showcases

All three run on both platforms:

- **Cartoon clip**: a 20-second day-to-night story. One MT clock drives the sky,
  sun, moon, walk, lights and smoke tracks; CSS keyframes run the loops (blink,
  twinkle, wings); the BG crossfades captions. It plays, pauses and scrubs.
- **Onboarding**: pages follow the finger with three parallax depths per page,
  stretching dots and a velocity-aware spring snap, all on the MT. The BG only
  hears the settled page, which grows the chart and pops a badge.
- **Product card**: a like pop and burst, a colour crossfade, odometer digits, a
  fly-to-cart arc and a cart bounce, plus a toast via `lynxEnter`/`lynxLeave`.

### 5. Platform differences found

- `layoutchange` `left`/`top`: page-relative on iOS, `0,0` on Android for wrapped
  tiles. Width and height agree. Don't use them for positions within a parent.
- A tap's `detail.x/y` are page coordinates; `changedTouches[0].x/y` are relative
  to the element.
- AnimaX `repeat` and seek-after-completion, as above.

### 6. Gaps in ng-lynx this turned up

Items 1–5 and 7 are fixed in ng-lynx on this branch; 6 is not.

1. **Fixed.** `LynxAnimationEvent` declared `animation_name` / `animation_type` at
   the top level, but they arrive in `event.detail`. `LynxAnimationEvent` and
   `LynxTransitionEvent` now type `detail` as `LynxAnimationEventDetail`
   (`animation_name`, `animation_type`, `new_animator`). The top-level fields stay,
   marked deprecated.
2. **Fixed.** `LynxAnimationOptions.fill` was missing `'both'`, which the engine
   accepts. It has it now, as the Main-Thread options already did.
3. **Fixed.** A `'main thread'` helper imported from a plain `.ts` file that isn't
   in `mainThreadModules` reached the Main Thread as its Background-Thread stub
   and threw a misleading error when called. The build now warns, naming the file
   and the option. On the Main Thread the stub's error now says the same.
4. **Fixed.** `MainThreadElement` hid its native element, so `@lynx-js/motion`'s
   full API needed a hand-made adapter that reached into a private field. The
   handle now exposes the native element as `element`, like ReactLynx's
   `MainThread.Element`. The getter isn't enumerable, so it doesn't show up when
   the handle is serialised. `animate(ref.current, …)` and selectors work as
   documented.
5. **Fixed.** An unknown tag silently became a `<view>`. A dev build now warns
   once per tag when an element is neither a Lynx element, an Angular component
   nor in `nativeElements`, and says to add it to `nativeElements`.
6. **Not fixed.** The project's `tsc` doesn't type-check templates; only the
   rspeedy build does, so template errors show up only there. That is how the
   example is set up, not something in the library.
7. **Fixed.** On an element Angular doesn't know (`CUSTOM_ELEMENTS_SCHEMA`),
   `$event` was typed as a DOM `Event`, so reading `detail` needed a cast. Angular
   types it from a directive whose selector is the tag, so ng-lynx now has one for
   `<animax-view>` (`LynxAnimaxView`, outside `LYNX_ELEMENTS`), and AnimaX's
   methods are in the typed `invoke()`. For other native elements, docs/guide/typed-templates.md shows
   how an app declares its own directive by extending `LynxStandardElement`.
   Checking the payloads on both platforms found that `error` carries `msg`, not
   the `data` Lynx's own AnimaX example types.

### 7. How it was tested

Each screen was opened by deep link in Explorer. Motion was checked from screen
recordings split into frame strips (Android `screenrecord`), from simulator
screenshots (iOS), and with small measurements (a hand-angle reader for the
clock, event logs on screen). The emulator ran Main-Thread loops at about 34 fps
while recording, so it says nothing about smoothness on a real phone.
