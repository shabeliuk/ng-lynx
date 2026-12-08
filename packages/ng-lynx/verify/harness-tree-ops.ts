/**
 * Randomized check that the Main Thread is never asked for an impossible tree
 * operation. A real engine keeps its own tree: removing a node that isn't a
 * child, inserting one that's still attached ("FiberElement re-insert node"),
 * or anchoring on a stranger fails there, while a lenient mock shrugs.
 *
 * Every kind of structure Angular moves around is changed at random, several
 * changes to a pass: `@for` reordered, grown and shrunk (nested too), `@if` and
 * `@switch` around and inside it, multi-root `<ng-container>`, content projected
 * into a component that shows it in one of two places, and one
 * `<ng-template>` stamped through `ngTemplateOutlet`, some of it animating out
 * with `lynxLeave`. At the end the Main Thread's tree must also match a fresh
 * render of the same state.
 *
 * Run with: `npm run verify:tree-ops`.
 */
import '@angular/compiler';

import { NgTemplateOutlet } from '@angular/common';
import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core';

import { bootstrapLynxApplication, LynxLeave } from 'ng-lynx';
import 'ng-lynx/main-thread';

import { assert, findByClass, getPage, installMockPapi, type MockEl, tick } from './mock-papi.js';

interface State {
  items: number[];
  skeletons: boolean;
  flags: boolean[];
  mode: number;
  side: boolean;
}

const state = signal<State>({ items: [1, 2, 3], skeletons: true, flags: [true, false, true], mode: 0, side: false });

@Component({
  selector: 'two-slots',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    @if (side()) {
      <view class="left"><ng-content /></view>
    }
    <view class="mid"><ng-content select=".named" /></view>
    @if (!side()) {
      <view class="right"></view>
    }
  `,
})
class TwoSlotsComponent {
  protected readonly side = () => state().side;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LynxLeave, NgTemplateOutlet, TwoSlotsComponent],
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <view class="root">
      @if (s().flags[0]) {
        <view class="first"></view>
      }
      @if (s().skeletons) {
        @for (i of [1, 2, 3]; track i) {
          <view class="skeleton"><view class="line"></view></view>
        }
      } @else {
        @for (id of s().items; track id; let i = $index) {
          <two-slots>
            <view [class]="'body-' + id">
              @if (s().flags[1]) {
                <view class="extra"></view>
              }
            </view>
            @if (s().flags[2]) {
              <view class="named"></view>
            }
          </two-slots>
          <ng-container>
            <view [class]="'pair-a-' + id" lynxLeave="gone" [lynxLeaveTimeout]="3"></view>
            @switch ((id + s().mode) % 3) {
              @case (0) {
                <view class="zero"></view>
              }
              @case (1) {
                <text class="one">one</text>
              }
            }
          </ng-container>
          @if (i === 1) {
            <ng-container *ngTemplateOutlet="tail; context: { $implicit: id }" />
          }
        }
      }
      <ng-template #tail let-id>
        <view [class]="'tail-' + id" lynxLeave="gone" [lynxLeaveTimeout]="3"></view>
        @for (n of s().items; track n) {
          <text>{{ n }}</text>
        }
      </ng-template>
      <view class="last"></view>
    </view>
  `,
})
class AppComponent {
  protected readonly s = state;
}

const violations: string[] = [];
const attachedTo = new Map<MockEl, MockEl>();
let step = 'bootstrap';

const label = (el: MockEl) => `${el.tag ?? el.type}.${String(el.attrs['class'] ?? el.classes ?? '')}#${el.uid ?? ''}`;

/** Wrap the mock's tree calls so that what an engine would refuse is recorded. */
function guardTree(): void {
  const g = globalThis as Record<string, any>;
  const append = g.__AppendElement;
  const insert = g.__InsertElementBefore;
  const remove = g.__RemoveElement;
  const attach = (call: string, parent: MockEl, child: MockEl) => {
    const holder = attachedTo.get(child);
    if (holder) violations.push(`${step}: ${call} of ${label(child)} into ${label(parent)} while still in ${label(holder)}`);
    attachedTo.set(child, parent);
  };
  g.__AppendElement = (p: MockEl, c: MockEl) => {
    attach('append', p, c);
    append(p, c);
  };
  g.__InsertElementBefore = (p: MockEl, c: MockEl, anchor: MockEl) => {
    attach('insert', p, c);
    if (attachedTo.get(anchor) !== p) violations.push(`${step}: anchor ${label(anchor)} isn't in ${label(p)}`);
    insert(p, c, anchor);
  };
  g.__RemoveElement = (p: MockEl, c: MockEl) => {
    if (attachedTo.get(c) !== p) violations.push(`${step}: remove of ${label(c)} from ${label(p)}, which doesn't hold it`);
    attachedTo.delete(c);
    remove(p, c);
  };
}

/** The tree below `el` as one string: types, classes and text, in order. */
function shape(el: MockEl): string {
  const own = `${el.type}.${String(el.attrs['class'] ?? el.classes?.join?.(' ') ?? '')}${el.text ? `"${el.text}"` : ''}`;
  return el.children.length ? `${own}(${el.children.map(shape).join(',')})` : own;
}

let seed = 1;
const random = (n: number) => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};

function mutate(s: State): State {
  const next: State = { ...s, items: [...s.items], flags: [...s.flags] };
  switch (random(9)) {
    case 0:
      next.items.splice(random(next.items.length + 1), 0, Math.max(0, ...next.items) + 1);
      break;
    case 1:
      if (next.items.length) next.items.splice(random(next.items.length), 1);
      break;
    case 2:
      next.items.reverse();
      break;
    case 3:
      if (next.items.length > 1) {
        const [moved] = next.items.splice(random(next.items.length), 1);
        next.items.splice(random(next.items.length + 1), 0, moved!);
      }
      break;
    case 4:
      next.skeletons = !next.skeletons;
      break;
    case 5:
      next.flags[random(3)] = !next.flags[random(3)];
      break;
    case 6:
      next.mode++;
      break;
    case 7:
      next.side = !next.side;
      break;
    default:
      next.items = next.items.map((_, i) => 100 + random(6) * 10 + i);
      break;
  }
  return next;
}

async function main(): Promise<void> {
  installMockPapi();
  guardTree();
  (globalThis as Record<string, any>).renderPage({});
  await bootstrapLynxApplication(AppComponent);
  await tick();
  await tick();

  const STEPS = 1500;
  const history: State[] = [];
  for (let i = 0; i < STEPS && violations.length === 0; i++) {
    const changes = 1 + random(4);
    let next = state();
    for (let c = 0; c < changes; c++) next = mutate(next);
    next.items = [...new Set(next.items)].slice(0, 6);
    step = `step ${i} (${JSON.stringify(next)})`;
    state.set(next);
    history.push(next);
    await tick();
  }
  // The last leave animations end.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await tick();

  assert(violations.length === 0, `no impossible tree operation in ${history.length} passes${violations.length ? `:\n    ${violations.slice(0, 5).join('\n    ')}` : ''}`);
  const root = findByClass(getPage(), 'root');
  assert(root != null, 'the root view is there');
  const live = shape(root!);
  const final = state();

  // The same state rendered from nothing must give the same tree.
  installMockPapi();
  attachedTo.clear();
  guardTree();
  step = 'fresh render';
  (globalThis as Record<string, any>).renderPage({});
  state.set(final);
  await bootstrapLynxApplication(AppComponent);
  await tick();
  await tick();
  const fresh = findByClass(getPage(), 'root');
  assert(fresh != null && shape(fresh) === live, 'the churned tree matches a fresh render of the same state');
}

main().then(
  () => console.log('\n✅ Tree operations stay valid under churn.\n'),
  (err) => {
    console.error('\n❌ Tree-operation verification failed:\n', err);
    process.exit(1);
  },
);
