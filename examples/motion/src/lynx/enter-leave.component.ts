import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LynxEnter, LynxLeave } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * ng-lynx's `lynxEnter` / `lynxLeave` (docs/main-thread/animations.md): enter classes on creation, leave
 * classes on removal, the element kept until its own `animationend`/`transitionend`.
 */
@Component({
  selector: 'l-enter-leave',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxEnter, LynxLeave],
  template: `
    <demo-page title="lynxEnter / lynxLeave" family="Lynx">
      <demo-case title="List: add and remove" note="New rows drop in; a tapped row slides out and collapses, then the rows below close the gap." status="ok">
        <view class="row"><view class="btn" (tap)="add()"><text class="btn-label">Add item</text></view></view>
        @for (item of items(); track item) {
          <view class="lel-row" lynxEnter="lel-row-in" lynxLeave="lel-row-out" (tap)="remove(item)">
            <text class="btn-label">Item {{ item }} — tap to remove</text>
          </view>
        }
      </demo-case>

      <demo-case title="Panel: @if with a transition-based leave" note="Enter is a keyframe; leave is a transition (lynxLeave waits for transitionend)." status="ok">
        <view class="row"><view class="btn" (tap)="panel.set(!panel())"><text class="btn-label">Toggle panel</text></view></view>
        <view class="lel-panel-slot">
          @if (panel()) {
            <view class="lel-panel" lynxEnter="lel-panel-in" lynxLeave="lel-panel-out">
              <text class="btn-label">Hello from the panel</text>
            </view>
          }
        </view>
      </demo-case>

      <demo-case title="Toasts" note="Each toast enters with a spring-ish overshoot and leaves on its own after 2s." status="ok">
        <view class="row"><view class="btn" (tap)="toast()"><text class="btn-label">Show toast</text></view></view>
        <view class="lel-toasts">
          @for (t of toasts(); track t) {
            <view class="lel-toast" lynxEnter="lel-toast-in" lynxLeave="lel-toast-out">
              <text class="btn-label">✓ Saved #{{ t }}</text>
            </view>
          }
        </view>
      </demo-case>

      <demo-case title="@switch: crossfade between states" note="Three states, each a block inside @switch; the old one leaves while the new one enters on top." status="ok">
        <view class="row">
          @for (s of states; track s) {
            <view class="btn" [class.btn-on]="state() === s" (tap)="state.set(s)"><text class="btn-label">{{ s }}</text></view>
          }
        </view>
        <view class="lel-switch">
          @switch (state()) {
            @case ('loading') { <view class="lel-state lel-loading" lynxEnter="lel-fade-in" lynxLeave="lel-fade-out"><text class="btn-label">Loading…</text></view> }
            @case ('done') { <view class="lel-state lel-done" lynxEnter="lel-fade-in" lynxLeave="lel-fade-out"><text class="btn-label">Done ✓</text></view> }
            @case ('error') { <view class="lel-state lel-error" lynxEnter="lel-shake-in" lynxLeave="lel-fade-out"><text class="btn-label">Error ✕</text></view> }
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxEnterLeaveDemo {
  protected readonly items = signal([1, 2, 3]);
  protected readonly panel = signal(false);
  protected readonly toasts = signal<number[]>([]);
  protected readonly states = ['loading', 'done', 'error'];
  protected readonly state = signal('loading');
  private next = 4;
  private nextToast = 1;

  protected add(): void {
    this.items.update((items) => [...items, this.next++]);
  }

  protected remove(item: number): void {
    this.items.update((items) => items.filter((value) => value !== item));
  }

  protected toast(): void {
    const id = this.nextToast++;
    this.toasts.update((toasts) => [...toasts, id]);
    setTimeout(() => this.toasts.update((toasts) => toasts.filter((value) => value !== id)), 2000);
  }
}
