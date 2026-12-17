/**
 * Headless verification of the dev warning for a tag that renders as a plain
 * `<view>`: not a Lynx element, not in `nativeElements`, and not a component
 * (runtime/src/unknown-tags.ts). Component selectors and `<router-outlet>` stay
 * quiet; each unknown tag is reported once.
 *
 * Built with `VERIFY_DEV=true`, because the warning is dev-only.
 *
 * Run with: `npm run verify:unknown-tags`.
 */
import '@angular/compiler';

import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core';

import { bootstrapLynxApplication } from 'ng-lynx';
import 'ng-lynx/main-thread';

import { assert, installMockPapi, tick } from './mock-papi.js';

@Component({
  selector: 'fancy-box',
  standalone: true,
  template: `<view></view>`,
})
class FancyBox {}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FancyBox],
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <fancy-box></fancy-box>
    <fancy-box></fancy-box>
    <mystery-widget></mystery-widget>
    <mystery-widget></mystery-widget>
    <animax-view></animax-view>
    <router-outlet></router-outlet>
    <view><text>plain</text></view>
    @if (late()) {
      <late-widget></late-widget>
      <mystery-widget></mystery-widget>
    }
  `,
})
class TestComponent {
  readonly late = signal(false);
}

// What `nativeElements: ['animax-view']` defines in a real build.
(globalThis as unknown as { __NATIVE_ELEMENTS__: string[] }).__NATIVE_ELEMENTS__ = ['animax-view'];

installMockPapi();
const warnings: string[] = [];
const warn = console.warn;
console.warn = (message: unknown) => {
  if (typeof message === 'string' && message.includes('renders as a plain <view>')) warnings.push(message);
};

(globalThis as unknown as { renderPage(data: object): void }).renderPage({});
const app = await bootstrapLynxApplication(TestComponent);
await tick();

console.log('\n=== First pass ===');
for (const message of warnings) console.log(message);
assert(warnings.length === 1, 'one warning on the first pass');
assert(warnings[0]!.includes('<mystery-widget>') && warnings[0]!.includes("'mystery-widget' to `nativeElements`"), 'names the tag and the option');
const about = (tag: string) => warnings.some((m) => m.startsWith(`[ng-lynx] <${tag}>`));
assert(!about('fancy-box'), 'a component selector is not reported');
assert(!about('animax-view'), 'a tag listed in nativeElements is not reported');
assert(!about('router-outlet'), '<router-outlet> is not reported');
assert(!about('view') && !about('text'), 'built-in elements are not reported');

console.log('\n=== A later pass ===');
const root = app.components[0]!.instance as TestComponent;
root.late.set(true);
app.tick();
await tick();
for (const message of warnings.slice(1)) console.log(message);
assert(warnings.length === 2 && warnings[1]!.startsWith('[ng-lynx] <late-widget>'), 'a tag first created later is reported then; mystery-widget is not reported again');

console.warn = warn;
console.log('\nunknown-tags: all checks passed');
