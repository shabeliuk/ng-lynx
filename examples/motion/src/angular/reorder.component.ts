import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxLeave, LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

const ROW = 40; // row height + gap, px

/**
 * angular.dev "Reordering list": `@for (item of items; track item)` with
 * `animate.leave="fade"`. A reorder isn't a leave, so on the web the rows simply
 * jump too. The second list animates the moves with FLIP: each row's old and new
 * index give a distance, and `animate()` plays from that offset back to 0.
 */
@Component({
  selector: 'a-reorder',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxLeave],
  template: `
    <demo-page title="Reorder list" family="Angular">
      <demo-case title="As written: track item + animate.leave=&quot;fade&quot;" note="Randomize: rows jump to their new places, the same as in a browser (the guide's example doesn't animate moves). Its animate.leave is inert on Lynx, like on the animate.enter / leave screen." status="ok">
        <view class="toggle-btn" (tap)="randomize()"><text class="toggle-btn-text">Randomize</text></view>
        <view class="items">
          @for (item of items(); track item) {
            <text class="item reorder-item" animate.leave="fade">{{ item }}</text>
          }
        </view>
      </demo-case>

      <demo-case title="FLIP moves + lynxLeave removal" note="First (old index) → Last (new index) → Invert (translateY by the difference) → Play (animate() to 0). Removal skips FLIP: lynxLeave keeps the row in the layout, so its leave keyframes collapse its height and the rows below follow." status="ok">
        <view class="row">
          <view class="toggle-btn" (tap)="shuffleFlip()"><text class="toggle-btn-text">Shuffle</text></view>
          <view class="toggle-btn" (tap)="sortFlip()"><text class="toggle-btn-text">Sort</text></view>
          <view class="toggle-btn" (tap)="addFlip()"><text class="toggle-btn-text">Add</text></view>
        </view>
        <view class="items">
          @for (item of flip(); track item) {
            <view [id]="'flip-' + item" class="flip-row" lynxLeave="flip-out" (tap)="removeFlip(item)">
              <text class="btn-label">{{ item }}</text>
            </view>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class AngularReorderDemo {
  private readonly lynx = inject(LynxObject);
  protected readonly items = signal(['stuff', 'things', 'cheese', 'paper', 'scissors', 'rock']);
  protected readonly flip = signal(['apple', 'banana', 'cherry', 'date', 'elder', 'fig']);
  private extra = 0;

  protected randomize(): void {
    this.items.set(shuffle(this.items()));
  }

  protected shuffleFlip(): void {
    this.move(shuffle(this.flip()));
  }

  protected sortFlip(): void {
    this.move([...this.flip()].sort());
  }

  protected addFlip(): void {
    const name = ['grape', 'kiwi', 'lemon', 'mango', 'nectarine'][this.extra++ % 5] + (this.extra > 5 ? this.extra : '');
    this.move([name, ...this.flip()]);
  }

  protected removeFlip(item: string): void {
    // lynxLeave keeps the row in the layout while it plays, so no FLIP here:
    // its leave keyframes collapse its height, and the rows below follow.
    this.flip.set(this.flip().filter((value) => value !== item));
  }

  /** FLIP: set the new order, then play each moved row from where it was. */
  private move(next: string[]): void {
    const before = new Map(this.flip().map((item, i) => [item, i]));
    this.flip.set(next);
    // After this change is rendered: the rows sit at their new places.
    setTimeout(() => {
      next.forEach((item, i) => {
        const was = before.get(item);
        const dy = was === undefined ? -ROW : (was - i) * ROW;
        if (dy === 0) return;
        this.lynx.getElementById(`flip-${item}`)?.animate(
          [
            { transform: `translateY(${dy}px)`, opacity: was === undefined ? 0 : 1 },
            { transform: 'translateY(0px)', opacity: 1 },
          ],
          { duration: 450, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', name: `flip-${item}-${Date.now()}` },
        );
      });
    }, 0);
  }
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
