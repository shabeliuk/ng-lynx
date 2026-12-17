import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxEnter, LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

const COLS = 4;
const CELL = 78; // tile 70 + gap 8

/**
 * FLIP on a grid: First (each tile's old cell) → Last (render the new order) →
 * Invert (translate by old − new) → Play (animate() back to none). Lynx lays the
 * tiles out; FLIP only adds the motion between two layouts.
 */
@Component({
  selector: 'o-flip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxEnter],
  template: `
    <demo-page title="FLIP" family="Other">
      <demo-case title="Grid shuffle, sort, filter" note="Moves animate with a slight stagger. Filtering runs in two phases: the odd tiles shrink in place with animate(), then they're removed and the rest FLIP into the gaps. Returning tiles pop in with lynxEnter." status="ok">
        <view class="row">
          <view class="btn" (tap)="shuffle()"><text class="btn-label">Shuffle</text></view>
          <view class="btn" (tap)="sort()"><text class="btn-label">Sort</text></view>
          <view class="btn" [class.btn-on]="evenOnly()" (tap)="toggleEven()"><text class="btn-label">Even only</text></view>
        </view>
        <view class="flip-grid">
          @for (n of tiles(); track n) {
            <view [id]="'tile-' + n" class="flip-tile" lynxEnter="flip-pop" [style.background-color]="color(n)">
              <text class="flip-num">{{ n }}</text>
            </view>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherFlipDemo {
  private readonly lynx = inject(LynxObject);
  private readonly all = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly tiles = signal(this.all);
  protected readonly evenOnly = signal(false);

  protected color(n: number): string {
    return `hsl(${(n * 29) % 360}, 70%, 55%)`;
  }

  protected shuffle(): void {
    const next = [...this.tiles()];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j]!, next[i]!];
    }
    this.apply(next);
  }

  protected sort(): void {
    this.apply([...this.tiles()].sort((a, b) => a - b));
  }

  protected toggleEven(): void {
    this.evenOnly.update((on) => !on);
    if (!this.evenOnly()) {
      // The odd tiles come back with their lynxEnter pop; the rest FLIP.
      this.apply(this.all);
      return;
    }
    // Two phases: the odd tiles shrink in place first, then they're removed and
    // the even ones FLIP into the gaps. Removing them at once would collapse
    // the grid before anything could shrink.
    const leaving = this.tiles().filter((n) => n % 2 !== 0);
    for (const n of leaving) {
      this.lynx.getElementById(`tile-${n}`)?.animate(
        [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.2)', opacity: 0 }],
        { duration: 260, easing: 'ease-in', fill: 'forwards', name: `out${n}-${Date.now()}` },
      );
    }
    setTimeout(() => this.apply(this.tiles().filter((n) => n % 2 === 0)), 260);
  }

  private apply(next: number[]): void {
    const before = new Map(this.tiles().map((n, i) => [n, i]));
    this.tiles.set(next);
    setTimeout(() => {
      next.forEach((n, i) => {
        const was = before.get(n);
        if (was === undefined || was === i) return;
        const dx = ((was % COLS) - (i % COLS)) * CELL;
        const dy = (Math.floor(was / COLS) - Math.floor(i / COLS)) * CELL;
        this.lynx.getElementById(`tile-${n}`)?.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }],
          { duration: 500, delay: i * 20, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)', fill: 'backwards', name: `t${n}-${Date.now()}` },
        );
      });
    }, 0);
  }
}
