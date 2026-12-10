import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { LynxLeave } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

const PASSES = 400;

/** A wrapper component, so rows are projected into a host element as real apps do. */
@Component({
  selector: 'churn-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `<view><ng-content /></view>`,
})
class ChurnRowComponent {}

/**
 * Rows swapped, reordered and animated out as fast as a timer allows, on a real engine:
 * run.mjs fails the run if the engine logs a refused tree operation. Wrappers with no
 * style of their own stay layout-only until a class makes them real views.
 */
@Component({
  selector: 'app-churn',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, ChurnRowComponent, LYNX_ELEMENTS, LynxLeave],
  host: { class: 'fill' },
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Churn</text>
      <view class="button" [flatten]="false" accessibility-label="Start churn" (tap)="start()">
        <text class="button-label">Start churn</text>
      </view>
      <text class="line" [flatten]="false">Churn: {{ done() }} of {{ total }}</text>
      <scroll-view class="fill" scroll-orientation="vertical">
        @if (skeleton()) {
          @for (i of [1, 2, 3, 4]; track i) {
            <view><view class="boxes"><view class="box"></view></view></view>
          }
        } @else {
          @for (id of ids(); track id) {
            <churn-row>
              <view lynxLeave="gone" [lynxLeaveTimeout]="30">
                <view [class.boxes]="painted()">
                  <text class="line" [flatten]="false">Row {{ id }}</text>
                </view>
              </view>
            </churn-row>
            @if (painted()) {
              <view lynxLeave="gone" [lynxLeaveTimeout]="30"><text class="line">after {{ id }}</text></view>
            }
          }
        }
      </scroll-view>
    </view>
  `,
})
export class ChurnComponent {
  protected readonly total = PASSES;
  protected readonly done = signal(0);
  protected readonly skeleton = signal(true);
  protected readonly painted = signal(false);
  protected readonly ids = signal([1, 2, 3, 4]);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected start(): void {
    clearTimeout(this.timer);
    this.done.set(0);
    let seed = 7;
    const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    let next = 5;
    const pass = (): void => {
      switch (random(6)) {
        case 0:
          this.skeleton.update((on) => !on);
          break;
        case 1:
          this.painted.update((on) => !on);
          break;
        case 2:
          this.ids.update((ids) => [...ids].reverse());
          break;
        case 3:
          this.ids.update((ids) => (ids.length > 1 ? [...ids.slice(1), ids[0]!] : ids));
          break;
        case 4:
          this.ids.update((ids) => ids.filter((_, i) => i !== random(ids.length || 1)));
          break;
        default:
          this.ids.update((ids) => (ids.length < 6 ? [...ids, next++] : ids));
          break;
      }
      this.done.update((count) => count + 1);
      if (this.done() < PASSES) this.timer = setTimeout(pass, random(4) * 12);
      else {
        this.skeleton.set(false);
        this.painted.set(false);
        this.ids.set([3, 1, 2]);
      }
    };
    pass();
  }
}
