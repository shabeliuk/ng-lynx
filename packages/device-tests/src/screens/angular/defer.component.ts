import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * The control flow Angular adds around `@defer`: every trigger that has a meaning on Lynx
 * (a timer, a condition, idle), `@placeholder` and `@loading`, plus `@switch` and `@let`.
 * `on interaction` and `on hover` listen for DOM events, which Lynx never sends, so they
 * are not here.
 */
@Component({
  selector: 'app-defer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Defer</text>
      @defer (on timer(600)) {
        <text class="line" [flatten]="false">Timer block rendered</text>
      } @placeholder {
        <text class="line" [flatten]="false">Timer placeholder</text>
      }
      @defer (when ready()) {
        <text class="line" [flatten]="false">Condition block rendered</text>
      } @placeholder {
        <text class="line" [flatten]="false">Condition placeholder</text>
      }
      @defer (on idle) {
        <text class="line" [flatten]="false">Idle block rendered</text>
      } @placeholder {
        <text class="line" [flatten]="false">Idle placeholder</text>
      }
      @defer (on immediate) {
        <text class="line" [flatten]="false">Immediate block rendered</text>
      }
      <view class="button" [flatten]="false" accessibility-label="Make ready" (tap)="ready.set(true)">
        <text class="button-label">Make ready</text>
      </view>
      <view class="button" [flatten]="false" accessibility-label="Next mode" (tap)="nextMode()">
        <text class="button-label">Next mode</text>
      </view>
      @switch (mode()) {
        @case ('one') {
          <text class="line" [flatten]="false">Switch case one</text>
        }
        @case ('two') {
          <text class="line" [flatten]="false">Switch case two</text>
        }
        @default {
          <text class="line" [flatten]="false">Switch default</text>
        }
      }
      @let doubled = steps() * 2;
      <text class="line" [flatten]="false">Let: {{ doubled }}</text>
    </view>
  `,
})
export class DeferComponent {
  protected readonly ready = signal(false);
  protected readonly steps = signal(0);
  protected readonly mode = signal('one');

  protected nextMode(): void {
    this.steps.update((n) => n + 1);
    this.mode.set(this.steps() === 1 ? 'two' : 'other');
  }
}
