# Examples

18 runnable apps, grouped by what you want to build. They share one look and one frame, so what differs is
what each is about. Most have tabs, one per use case, and every README says which file to read.

```bash
pnpm install
pnpm --filter ng-lynx build        # the examples link the package's dist
cd examples/lists                  # or any other
npm run dev
```

Scan the QR code with [Lynx Explorer](https://lynxjs.org/guide/start/quick-start), or open the web preview the
command prints.

## Start here

<table>
<tr>
<td valign="top"><a href="hello-world/README.md"><img src="../docs/images/examples/hello-world.jpg" width="180" alt="The Hello world example"></a><br><b><a href="hello-world/README.md">Hello world</a></b><br>The smallest app: signals, a list and an animation. Copy from this one.</td>
<td valign="top"><a href="performance/README.md"><img src="../docs/images/examples/performance.jpg" width="180" alt="The Performance lab example"></a><br><b><a href="performance/README.md">Performance lab</a></b><br>Count the frames while the app is busy, on one thread and on two.</td>
</tr>
</table>

## The screens every app has

<table>
<tr>
<td valign="top"><a href="lists/README.md"><img src="../docs/images/examples/lists-prices.jpg" width="180" alt="The Long lists example"></a><br><b><a href="lists/README.md">Long lists</a></b><br>10,000 rows with live prices, a search and a sort.</td>
<td valign="top"><a href="forms/README.md"><img src="../docs/images/examples/forms-signup.jpg" width="180" alt="The Forms example"></a><br><b><a href="forms/README.md">Forms</a></b><br>Reactive forms and <code>ngModel</code> on native inputs, ten controls, themes.</td>
<td valign="top"><a href="shop/README.md"><img src="../docs/images/examples/shop.jpg" width="180" alt="The Shop example"></a><br><b><a href="shop/README.md">Shop</a></b><br>A waterfall catalogue, and pictures that follow the finger.</td>
<td valign="top"><a href="router/README.md"><img src="../docs/images/examples/router.jpg" width="180" alt="The Navigation example"></a><br><b><a href="router/README.md">Navigation</a></b><br>Routes, parameters, and pages loaded when someone opens them.</td>
</tr>
</table>

## What makes it feel native

<table>
<tr>
<td valign="top"><a href="worklet/README.md"><img src="../docs/images/examples/worklet.jpg" width="180" alt="The UI-thread handlers example"></a><br><b><a href="worklet/README.md">UI-thread handlers</a></b><br>Drag a box while Angular is busy. It still follows.</td>
<td valign="top"><a href="ui-gallery/README.md"><img src="../docs/images/examples/ui-gallery.jpg" width="180" alt="The UI gallery example"></a><br><b><a href="ui-gallery/README.md">UI gallery</a></b><br>Six gestures to copy: drag, swipe, sheet, reorder, refresh.</td>
<td valign="top"><a href="motion/README.md"><img src="../docs/images/examples/motion.jpg" width="180" alt="The Motion lab example"></a><br><b><a href="motion/README.md">Motion lab</a></b><br>Every way to animate, 32 screens, and what works on iOS and Android.</td>
<td valign="top"><a href="elements/README.md"><img src="../docs/images/examples/elements-graphics.jpg" width="180" alt="The Native elements example"></a><br><b><a href="elements/README.md">Native elements</a></b><br>SVG, blur, dialogs, pagers, video and web pages.</td>
<td valign="top"><a href="device-security/README.md"><img src="../docs/images/examples/device-security-biometrics.jpg" width="180" alt="The Device security example"></a><br><b><a href="device-security/README.md">Device security</a></b><br>Face ID, fingerprints, and a token kept on the phone.</td>
</tr>
</table>

## Work that would freeze a web page

<table>
<tr>
<td valign="top"><a href="compute/README.md"><img src="../docs/images/examples/compute-water.jpg" width="180" alt="The Heavy computing example"></a><br><b><a href="compute/README.md">Heavy computing</a></b><br>three.js and WebAssembly, away from the UI thread.</td>
<td valign="top"><a href="canvas/README.md"><img src="../docs/images/examples/canvas-robot.jpg" width="180" alt="The Canvas and 3D example"></a><br><b><a href="canvas/README.md">Canvas and 3D</a></b><br>three.js with WebGL2, in a host app of your own.</td>
<td valign="top"><a href="genui/README.md"><img src="../docs/images/examples/genui.jpg" width="180" alt="The Retirement planner example"></a><br><b><a href="genui/README.md">Retirement planner</a></b><br>An AI assistant that answers with native screens.</td>
</tr>
</table>

## Bring what you have

<table>
<tr>
<td valign="top"><a href="styling/README.md"><img src="../docs/images/examples/styling-tailwind.jpg" width="180" alt="The Styling example"></a><br><b><a href="styling/README.md">Styling</a></b><br>Sass, Tailwind and responsive layouts.</td>
<td valign="top"><a href="components/README.md"><img src="../docs/images/examples/components.jpg" width="180" alt="The Components example"></a><br><b><a href="components/README.md">Components</a></b><br>Slots, components loaded later, and hot swap.</td>
<td valign="top"><a href="i18n/README.md"><img src="../docs/images/examples/i18n.jpg" width="180" alt="The Translations example"></a><br><b><a href="i18n/README.md">Translations</a></b><br>Angular's i18n: one bundle per language.</td>
<td valign="top"><a href="accessibility/README.md"><img src="../docs/images/examples/accessibility.jpg" width="180" alt="The Accessibility example"></a><br><b><a href="accessibility/README.md">Accessibility</a></b><br>A screen for VoiceOver and TalkBack.</td>
</tr>
</table>

The pictures are from the iOS simulator, and the ones of Device security from an Android emulator. Each app
opens and answers a tap in an automated flow on both ([device testing](../docs/contributing/device-testing.md#example-smoke-run)).

## Where the earlier examples went

On 2026-12-25 the 29 examples became 17. What was about the same thing is now one app with tabs.

| Before | Now |
| --- | --- |
| `list`, `virtual-list` | [`lists`](lists) |
| `ng-forms`, `lynx-forms`, `control-theme` | [`forms`](forms) |
| `gallery`, `product-detail` | [`shop`](shop) |
| `primitives`, `media` | [`elements`](elements) |
| `projection`, `dynamic-component`, `hot-swap` | [`components`](components) |
| `tailwind`, `responsive` | [`styling`](styling) |
| `threejs-water`, `threejs-rpg-skeleton`, `wasm-life` | [`compute`](compute) |
| `biometrics`, `secure-storage` | [`device-security`](device-security) |

## Adding one

`_kit` has the frame (`<demo-shell>`) and the styles (`demo.css`) they share. Copy a folder, keep the header, one
line on what to look at and a card per idea, and add a row to
[`packages/device-tests/examples-flow.mjs`](../packages/device-tests/examples-flow.mjs), which gives it a device test.
