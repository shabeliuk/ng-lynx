/**
 * A `<list-item>`'s placement attributes (`full-span`, `sticky-top`, …) go two ways: to the
 * item's element, which lays itself out full width only with `full-span` set on it, and to
 * the native `<list>` through `update-list-info`, where one that changes after the row was
 * announced has to go out as an `updateAction`. Found on Explorer 4.2 by the device tests'
 * waterfall screen, whose full-width head took one column.
 *
 * Run with: `npm run verify:list-info`.
 */
import '@angular/compiler';

import { Component, signal } from '@angular/core';
import { bootstrapLynxApplication } from 'ng-lynx';
import { publishEvent } from 'ng-lynx/internal/runtime';
import 'ng-lynx/main-thread';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { assert, driveList, findByClass, findByType, getPage, installMockPapi, type MockEl, tick } from './mock-papi.js';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="toggle" (tap)="wide.set(!wide())"></view>
    <view class="drop" (tap)="dropped.set(true)"></view>
    <view class="pin" (tap)="pinned.set(!pinned())"></view>
    <list list-type="waterfall" [span-count]="2">
      <list-item item-key="head" [full-span]="wide()" [sticky-top]="dropped() ? undefined : true" [recyclable]="!pinned()"></list-item>
      <list-item item-key="other"></list-item>
    </list>
  `,
})
class AppComponent {
  readonly wide = signal(false);
  readonly dropped = signal(false);
  readonly pinned = signal(false);
}

interface Info {
  insertAction: Record<string, unknown>[];
  removeAction: number[];
  updateAction: Record<string, unknown>[];
}

let list: MockEl;
const info = (): Info | undefined => list.attrs['update-list-info'] as Info | undefined;

async function tap(name: string): Promise<void> {
  delete list.attrs['update-list-info'];
  publishEvent(findByClass(getPage(), name)!.events['tap']!.sign, { type: 'tap' });
  await tick();
  await tick();
}

async function main(): Promise<void> {
  installMockPapi();
  (globalThis as unknown as { renderPage(data: object): void }).renderPage({});
  await bootstrapLynxApplication(AppComponent);
  await tick();
  await tick();
  list = findByType(getPage(), 'list')!;

  const head = (): MockEl => {
    const cell = list.attrs['update-list-info'] as Info;
    assert(cell.insertAction.length === 2, 'both rows are announced');
    driveList(list);
    return list.children[0]!;
  };
  console.log('\n=== Assertions: the first render ===');
  const item = head();
  assert(item.attrs['full-span'] === false && item.attrs['sticky-top'] === true, 'the element has the attributes');

  console.log('\n=== Assertions: a placement attribute that changes ===');
  await tap('toggle');
  assert(item.attrs['full-span'] === true, 'the element gets the new value');
  const on = info();
  assert(!!on && on.insertAction.length === 0 && on.removeAction.length === 0, 'no row is removed or inserted');
  const update = on?.updateAction[0] ?? {};
  assert(on?.updateAction.length === 1, 'one updateAction');
  assert(update['from'] === 0 && update['to'] === 0, 'for the row at position 0');
  assert(update['item-key'] === 'head' && update['type'] === 'list-item', 'with its item-key and type');
  assert(update['full-span'] === true && update['flush'] === false, 'carrying full-span: true');

  await tap('toggle');
  assert(info()?.updateAction[0]?.['full-span'] === false, 'turning it off sends false');

  await tap('drop');
  assert(info()?.updateAction[0]?.['sticky-top'] === false, 'removing sticky-top sends false');
  assert(item.attrs['sticky-top'] === undefined, 'and clears it on the element');

  await tap('drop');
  assert(info() === undefined, 'nothing is sent when nothing changed');

  console.log('\n=== Assertions: recyclable, which only the list reads ===');
  await tap('pin');
  assert(info()?.updateAction[0]?.['recyclable'] === false, 'turning recycling off reaches the list');
  assert(item.attrs['recyclable'] === undefined, 'and is not set on the element');
  await tap('pin');
  assert(info()?.updateAction[0]?.['recyclable'] === true, 'turning it back on too');

  console.log('\n✅ list-item placement attributes reach the list after the row was announced.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
