/**
 * Public members the area harnesses don't call, found with `npm run coverage`:
 * the row flags of `*lynxVirtualFor` and `*lynxLazyFor`, the getters of
 * `<lynx-select>` and `<lynx-slider>`, a field becoming touched, the router's
 * location, `lynx.reload()`, the response body the HTTP shim makes up, the
 * polyfills' lesser used methods, asset URLs, shared and native modules.
 *
 * Run with: `npm run verify:public-members`.
 */
import '@angular/compiler';

// The engine's partial `URL`, which the library's has to replace.
import { EngineURL } from './engine-globals.js';

import { Component, inject, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import {
  assert,
  driveList,
  findByClass,
  findByType,
  getPage,
  installMockPapi,
  tick,
  type MockEl,
  virtualizingList,
} from './mock-papi.js';

const g = globalThis as unknown as Record<string, unknown>;

// What PrimJS lacks, so that importing the library installs its own.
delete g['AbortController'];
delete g['AbortSignal'];
g['NativeModules'] = { Camera: { name: 'from the host' } };

async function settle(): Promise<void> {
  await tick();
  await tick();
}

function texts(el: MockEl): string[] {
  return [...(el.text == null ? [] : [el.text]), ...el.children.flatMap(texts)];
}

async function main(): Promise<void> {
  assert((g['URL'] as unknown) === EngineURL, "starts from the engine's URL");
  installMockPapi();
  await import('ng-lynx/main-thread');
  (g as unknown as { renderPage(data: object): void }).renderPage({});
  await import('ng-lynx/entry-background');
  const {
    bootstrapLynxApplication,
    bundlePublicPath,
    hasSharedModule,
    LynxLazyFor,
    LynxVirtualFor,
    lynxAssetUrl,
    lynxInitData,
    LYNX_NATIVE_MODULES,
    LynxSessionStorage,
    publishSharedModule,
    readSharedModule,
    sharedModuleExpression,
  } = await import('ng-lynx');
  const { LynxSelect, LynxSlider, LynxValueAccessor } = await import('ng-lynx/forms');
  const { LynxPlatformLocation } = await import('ng-lynx/router');
  const { installStreamlessFetchShim } = await import('ng-lynx/http');
  const { publishEvent } = await import('ng-lynx/internal/runtime');

  let constructed = 0;

  const Root = Component({
    selector: 'app-root',
    standalone: true,
    schemas: [NO_ERRORS_SCHEMA],
    imports: [LynxVirtualFor, LynxLazyFor, LynxSelect, LynxSlider, LynxValueAccessor, ReactiveFormsModule],
    template: `
      <list class="virtual" list-type="single">
        <list-item
          *lynxVirtualFor="let row of rows(); let first = first; let last = last; let even = even; let odd = odd"
          [attr.item-key]="row"
        >
          <text>{{ row }} first={{ first }} last={{ last }} even={{ even }} odd={{ odd }}</text>
        </list-item>
      </list>
      <list class="lazy" list-type="single">
        <list-item
          *lynxLazyFor="let row of rows(); trackBy: byRow; let first = first; let last = last; let even = even; let odd = odd"
        >
          <text>{{ row }} first={{ first }} last={{ last }} even={{ even }} odd={{ odd }}</text>
        </list-item>
      </list>
      <lynx-select #select [options]="options" [value]="'b'" [disabled]="true"></lynx-select>
      <lynx-slider #slider [min]="2" [max]="20" [step]="3"></lynx-slider>
      <text>select {{ select.value }} {{ select.disabled }}</text>
      <text>slider {{ slider.min }} {{ slider.max }} {{ slider.step }}</text>
      <input class="field" [formControl]="field" />
      <view class="styled" [style.color]="color()" [style.width.px]="10"></view>
    `,
  })(
    class {
      readonly rows = signal(['a', 'b', 'c']);
      readonly byRow = (_index: number, row: string): string => row;
      readonly options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ];
      readonly field = new FormControl('');
      readonly modules = inject(LYNX_NATIVE_MODULES);
      readonly color = signal<string | null>('red');
      readonly storage = inject(LynxSessionStorage);
      constructor() {
        constructed++;
      }
    },
  );
  const app = await bootstrapLynxApplication(Root);
  await settle();
  const instance = app.components[0].instance as InstanceType<typeof Root>;

  console.log('\n=== The row flags of both list directives ===');
  const expected = [
    'a first=true last=false even=true odd=false',
    'b first=false last=false even=false odd=true',
    'c first=false last=true even=true odd=false',
  ];
  for (const name of ['virtual', 'lazy']) {
    const list = findByClass(getPage(), name)!;
    // The lazy list asks for rows as it lays them out; the other holds them all.
    let rows: string;
    if (name === 'lazy') {
      const native = virtualizingList(list);
      native.layout(0, 2);
      await settle();
      rows = [0, 1, 2].flatMap((cell) => texts(native.cell(cell)!)).join('');
    } else {
      driveList(list);
      await settle();
      rows = texts(list).join('');
    }
    rows = rows.replace(/\s+/g, ' ');
    assert(
      expected.every((row) => rows.includes(row)),
      `${name}: first, last, even and odd are right on each of 3 rows`,
    );
  }
  instance.rows.set(['c']);
  await settle();
  const left = texts(findByClass(getPage(), 'virtual')!).join('').replace(/\s+/g, ' ');
  assert(left.includes('c first=true last=true'), 'the flags follow the array: the one row left is first and last');

  console.log('\n=== Control getters ===');
  const screen = texts(getPage()).join('').replace(/\s+/g, ' ');
  assert(screen.includes('select b true'), '<lynx-select> reads back its value and disabled');
  assert(screen.includes('slider 2 20 3'), '<lynx-slider> reads back min, max and step');

  console.log('\n=== A field that loses focus is touched ===');
  const field = findByClass(getPage(), 'field')!;
  assert(instance.field.untouched, 'untouched at first');
  publishEvent(field.events['blur']!.sign as string, { detail: { value: '' } });
  await settle();
  assert(instance.field.touched, '(blur) marks the control touched');

  console.log('\n=== Native modules ===');
  assert((instance.modules['Camera'] as { name: string }).name === 'from the host', "LYNX_NATIVE_MODULES is the host's");

  console.log('\n=== A style binding that becomes null ===');
  const styled = () => JSON.stringify(findByClass(getPage(), 'styled')!.style);
  assert(styled().includes('red'), 'the style is set');
  instance.color.set(null);
  await settle();
  assert(!styled().includes('red') && styled().includes('10px'), 'removes that style and leaves the others');

  // A subscription the application never stops itself: destroying it has to.
  const heard: unknown[] = [];
  instance.storage.subscribe('left-open', (value) => heard.push(value));
  instance.storage.set('left-open', 1);
  assert(heard.length === 1, 'a session storage subscription hears a write');

  console.log('\n=== lynx.reload() ===');
  const tt = (g['lynxCoreInject'] as { tt: { onAppReload(data: object): void } }).tt;
  const before = constructed;
  tt.onAppReload({ round: 2 });
  await settle();
  await settle();
  assert(constructed === before + 1, 'the application starts again');
  assert(app.destroyed, 'and the one before is destroyed');
  instance.storage.set('left-open', 2);
  assert(heard.length === 1, 'with its session storage subscription');
  assert((lynxInitData()() as { round?: number }).round === 2, "with the reload's init data");

  console.log('\n=== The router location ===');
  const location = new LynxPlatformLocation();
  const popped: unknown[] = [];
  const stop = location.onPopState((event) => popped.push(event.state));
  location.pushState({ page: 2 }, '', '/two?q=1#top');
  assert(location.href === '/two?q=1#top', 'href is the path, query and hash');
  assert(location.protocol === 'lynx:' && location.hostname === '' && location.port === '', 'there is no host');
  location.back();
  assert(location.pathname === '/', 'back() goes back');
  location.forward();
  assert(location.search === '?q=1' && location.hash === '#top', 'forward() goes forward again');
  assert(popped.length === 2, 'and each move tells the listener');
  stop();
  location.back();
  assert(popped.length === 2, 'until it stops listening');

  console.log('\n=== The body the HTTP shim makes for a Lynx response ===');
  const realFetch = g['fetch'];
  const engine = g['lynx'] as Record<string, unknown>;
  g['fetch'] = undefined;
  const bytes = new TextEncoder().encode('plain');
  engine['fetch'] = async () => ({ ok: true, status: 200, arrayBuffer: async () => bytes.buffer });
  assert(installStreamlessFetchShim() === true, "installs over the engine's fetch");
  type Shimmed = {
    text(): Promise<string>;
    body: { getReader(): { read(): Promise<{ done: boolean }>; cancel(): Promise<void>; releaseLock(): void } };
  };
  const response = await (g['fetch'] as (url: string) => Promise<Shimmed>)('https://example.test/');
  assert((await response.text()) === 'plain', 'text() decodes a response that only has bytes');
  const reader = response.body.getReader();
  await reader.cancel();
  reader.releaseLock();
  assert((await reader.read()).done, 'a cancelled reader has nothing more to read');
  g['fetch'] = realFetch;
  delete engine['fetch'];

  console.log('\n=== Polyfills ===');
  const controller = new AbortController();
  let aborted = 0;
  const onAbort = (): void => void aborted++;
  controller.signal.addEventListener('abort', onAbort);
  controller.signal.removeEventListener('abort', onAbort);
  controller.abort();
  assert(aborted === 0, 'a removed abort listener stays removed');
  const params = new URLSearchParams('a=1&b=2');
  const seen: string[] = [];
  params.forEach((value, name) => seen.push(`${name}${value}`));
  assert(seen.join() === 'a1,b2', 'URLSearchParams.forEach');
  assert([...params.keys()].join() === 'a,b' && [...params.values()].join() === '1,2', '.keys() and .values()');
  const url = new URL('https://one.test/path');
  url.href = 'https://two.test:81/other?x=1';
  assert(url.hostname === 'two.test' && url.port === '81' && url.search === '?x=1', 'setting URL.href parses it again');

  console.log('\n=== Asset URLs ===');
  assert(bundlePublicPath() === undefined && lynxAssetUrl('a.png') === 'a.png', 'unchanged without a public path');
  g['__webpack_public_path__'] = 'https://cdn.test/app/';
  assert(lynxAssetUrl('./a.png') === 'https://cdn.test/app/a.png', 'resolved against it');
  assert(lynxAssetUrl('/a.png') === 'https://cdn.test/app/a.png', 'with or without a leading slash');
  assert(lynxAssetUrl('data:x') === 'data:x', 'an absolute URL is left alone');
  g['__webpack_public_path__'] = '/';
  assert(bundlePublicPath() === undefined, 'a relative public path is no use');
  delete g['__webpack_public_path__'];

  console.log('\n=== Shared modules ===');
  assert(!hasSharedModule('x'), 'nothing before publishing');
  let message = '';
  try {
    readSharedModule('x');
  } catch (error) {
    message = (error as Error).message;
  }
  assert(message.includes('"x"'), 'reading a missing one names it');
  publishSharedModule('x', { answer: 42 });
  publishSharedModule('x', { answer: 1 });
  assert((readSharedModule('x') as { answer: number }).answer === 42, 'the first publish wins');
  const evaluated = new Function('lynx', `return ${sharedModuleExpression('x')}`)(engine) as { answer: number };
  assert(evaluated.answer === 42, 'the expression a dynamic bundle is built with reads the same one');

  console.log('\n✅ All public-member assertions passed.\n');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
