/**
 * `runOnMainThreadWithRender`: the call rides in the batch of the next render,
 * and the Main Thread runs it once that batch has applied, before it commits.
 *
 * Run with: `npm run verify:render-calls`.
 */
import '@angular/compiler';

import { Component, CUSTOM_ELEMENTS_SCHEMA, effect, inject, Injector, signal } from '@angular/core';

import {
  bootstrapLynxApplication,
  LynxMainThreadRef,
  mainThreadRef,
  runOnMainThread,
  runOnMainThreadWithRender,
} from 'ng-lynx';
import 'ng-lynx/entry-background';
import { setFirstScreenOps } from 'ng-lynx/main-thread';
import { defineMainThreadFunction, type MainThreadElement, type MainThreadRef } from 'ng-lynx/worklet';

import { assert, findByClass, getPage, installMockPapi, type MockEl, tick } from './mock-papi.js';

installMockPapi();

/** What the Main Thread did, in order. */
const log: string[] = [];
const g = globalThis as Record<string, any>;
const commit = g.__FlushElementTree;
g.__FlushElementTree = (...args: unknown[]) => {
  log.push('commit');
  commit(...args);
};

const rowOrder = () => (findByClass(getPage(), 'list')?.children ?? []).map((row: MockEl) => String(row.attrs['class'] ?? row.classes)).join(' ');

const probe = defineMainThreadFunction('probe', (label: string) => {
  log.push(`${label}: ${rowOrder()}`);
  return rowOrder();
});
const boom = defineMainThreadFunction('boom', () => {
  throw new Error('it broke');
});
const kindOf = defineMainThreadFunction('kindOf', (ref: MainThreadRef<MainThreadElement | null>) => ref.current?.getAttribute('kind') ?? null);

let app: AppComponent;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LynxMainThreadRef],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <view class="list">
      @for (id of ids(); track id) {
        <view [class]="'row-' + id"></view>
      }
    </view>
    @if (extra()) {
      <view kind="late" [lynxMainThreadRef]="ref"></view>
    }
  `,
})
class AppComponent {
  readonly ids = signal([1, 2, 3]);
  readonly extra = signal(false);
  readonly ref = mainThreadRef<MainThreadElement | null>(null);
  readonly injector = inject(Injector);
  constructor() {
    app = this;
  }
}

async function settle(): Promise<void> {
  await tick();
  await tick();
}

async function main(): Promise<void> {
  g.renderPage({});
  await bootstrapLynxApplication(AppComponent);
  await settle();

  console.log('\n=== The call runs with the change: after the ops, before the commit ===');
  log.length = 0;
  app.ids.set([3, 2, 1]);
  const reordered = runOnMainThreadWithRender(probe)('with');
  assert(log.length === 0, 'nothing runs until the render');
  assert((await reordered) === 'row-3 row-2 row-1', 'it resolves with the result, having seen the new order');
  await settle();
  assert(log.join(' | ') === 'with: row-3 row-2 row-1 | commit', `one commit, after the function: ${log.join(' | ')}`);

  console.log('\n=== Another call meanwhile does not take it along ===');
  log.length = 0;
  app.ids.set([1, 2, 3]);
  const queued = runOnMainThreadWithRender(probe)('with');
  const direct = runOnMainThread(probe)('direct');
  await Promise.all([queued, direct]);
  await settle();
  assert(log[0] === 'direct: row-3 row-2 row-1', `runOnMainThread goes at once, before the render: ${log.join(' | ')}`);
  assert(log.includes('with: row-1 row-2 row-3'), 'the queued call still waits for the render');
  assert(log.indexOf('with: row-1 row-2 row-3') === log.lastIndexOf('commit') - 1, 'and commits with it');

  console.log('\n=== With nothing to change, it still runs ===');
  log.length = 0;
  await runOnMainThreadWithRender(probe)('idle');
  await settle();
  assert(log.join(' | ') === 'idle: row-1 row-2 row-3 | commit', `a render is asked for: ${log.join(' | ')}`);

  console.log('\n=== Refs bound by the same render are there ===');
  app.extra.set(true);
  assert((await runOnMainThreadWithRender(kindOf)(app.ref)) === 'late', 'the ref points at the element this render created');

  console.log('\n=== From an effect, and when it throws ===');
  log.length = 0;
  const word = signal('');
  let fromEffect: Promise<string> | undefined;
  effect(
    () => {
      if (word()) fromEffect = runOnMainThreadWithRender(probe)(word());
    },
    { injector: app.injector },
  );
  word.set('effect');
  await settle();
  assert((await fromEffect) === 'row-1 row-2 row-3', 'a call made inside an effect works');
  log.length = 0;
  app.ids.set([2, 1, 3]);
  const error = await runOnMainThreadWithRender(boom)().catch((err: Error) => err.message);
  await settle();
  assert(error === 'it broke', 'a function that throws rejects');
  assert(rowOrder() === 'row-2 row-1 row-3' && log.includes('commit'), 'and the batch is still committed');

  console.log('\n=== With a first batch the snapshot already painted ===');
  const snapshot = String(g.__FIRST_OPS_STRING__);
  setFirstScreenOps(snapshot);
  g.renderPage({});
  log.length = 0;
  g.ngPatchUpdate({ data: snapshot, calls: [{ id: 'probe', args: JSON.stringify(['hydrated']), callId: 0 }] });
  assert(log.join(' | ') === 'hydrated: row-1 row-2 row-3 | commit', `the ops are skipped, the call is not: ${log.join(' | ')}`);
}

main().then(
  () => console.log('\n✅ runOnMainThreadWithRender assertions passed.\n'),
  (err) => {
    console.error('\n❌ runOnMainThreadWithRender verification failed:\n', err);
    process.exit(1);
  },
);
