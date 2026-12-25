import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  signal,
  ViewChild,
} from '@angular/core';

import { asLynxElement } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxListScrollEvent } from 'ng-lynx/elements';

interface Contact {
  id: number;
  name: string;
  role: string;
}

/**
 * A native `<list>` with Angular's `@for`: rows added, removed and reversed, the list's
 * scroll events, and a scroll from code. It builds every row, which is fine for hundreds;
 * for thousands use `*lynxLazyFor`, as the Live prices tab does.
 *
 * Key rules (see docs/guide/lists.md):
 *  - Direct children of `<list>` must be `<list-item>` elements.
 *  - Every `<list-item>` needs a stable `item-key` (bind it with
 *    `[attr.item-key]`). Placement hints like `estimated-main-axis-size-px`
 *    are also list-item "platform info" attributes.
 *  - `<list>` config (`list-type`, `span-count`, `scroll-orientation`) are
 *    normal attributes on the list itself.
 *  - Scroll events (`scroll`, `scrolltolower`, `scrolltoupper`, …) bind like
 *    any other event — `LynxRenderer2.listen()` is generic, no special-casing
 *    needed. Imperative scroll methods (`scrollToPosition`, `scrollBy`,
 *    `getVisibleCells`, `autoScroll`) go through the same `invoke()` selector
 *    query as any other element method (see docs/guide/element-queries.md).
 */
@Component({
  selector: 'app-contacts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="demo-body">
      <view class="demo-row">
        <view class="demo-button btn-add" (tap)="add()"><text class="demo-button-label">Add</text></view>
        <view class="demo-button demo-quiet btn-remove" (tap)="removeFirst()"><text class="demo-button-label">Remove first</text></view>
      </view>
      <view class="demo-row">
        <view class="demo-button demo-quiet btn-reverse" (tap)="reverse()"><text class="demo-button-label">Reverse</text></view>
        <view class="demo-button demo-quiet btn-top" (tap)="scrollToTop()"><text class="demo-button-label">Scroll to top</text></view>
      </view>
      <text class="demo-status">Contacts ({{ contacts().length }}) {{ status() }}</text>

      <list
        #listRef
        class="list"
        list-type="single"
        [span-count]="1"
        scroll-orientation="vertical"
        [lower-threshold-item-count]="1"
        (scroll)="onScroll($event)"
        (scrolltolower)="onLower()"
        (scrolltoupper)="onUpper()"
      >
        @for (c of contacts(); track c.id) {
          <list-item
            class="contact"
            [attr.item-key]="c.id"
            [estimated-main-axis-size-px]="64"
          >
            <text class="name">{{ c.name }}</text>
            <text class="role">{{ c.role }}</text>
          </list-item>
        }
      </list>
    </view>
  `,
})
export class ContactsScreen {
  // Decorator-based query: works under JIT (initializer-based viewChild() needs AOT).
  @ViewChild('listRef') listRef!: ElementRef;

  private nextId = 4;
  readonly contacts = signal<Contact[]>([
    { id: 1, name: 'Ada Lovelace', role: 'Engineer' },
    { id: 2, name: 'Alan Turing', role: 'Mathematician' },
    { id: 3, name: 'Grace Hopper', role: 'Admiral' },
  ]);
  readonly status = signal('');

  /**
   * `scrolltolower` only fires from an actual scroll-position change (native
   * scroll-delegate semantics, same as WeChat Mini Program's `onReachBottom`
   * — see docs/guide/events.md). Appending rows while already at the bottom
   * grows the list below the current position without any scroll happening,
   * so that event never re-fires — found on device: the status stayed
   * "reached the bottom" (now false, since there's unseen content below)
   * until the user scrolled again. Clear the stale claim here instead of
   * waiting on a native event that won't come.
   */
  add(): void {
    const id = this.nextId++;
    this.contacts.update((list) => [
      ...list,
      { id, name: `Contact ${id}`, role: 'New' },
    ]);
    if (this.status() === 'reached the bottom') {
      this.status.set('');
    }
  }

  removeFirst(): void {
    this.contacts.update((list) => list.slice(1));
  }

  reverse(): void {
    this.contacts.update((list) => [...list].reverse());
  }

  onScroll(event: LynxListScrollEvent): void {
    this.status.set(`scrollTop=${Math.round(event.detail?.scrollTop ?? 0)}`);
  }

  onLower(): void {
    this.status.set('reached the bottom');
  }

  onUpper(): void {
    this.status.set('reached the top');
  }

  scrollToTop(): void {
    asLynxElement(this.listRef.nativeElement).invoke({
      method: 'scrollToPosition',
      params: { position: 0, smooth: true },
      success: () => this.status.set('scrolled to top'),
    });
  }
}
