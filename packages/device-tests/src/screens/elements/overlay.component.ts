import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * `<overlay>`, built as Lynx documents it: one full-size child, the backdrop, with the
 * card inside. It's created hidden and shown afterwards, and removed when closed:
 * hidden alone, its content stayed on screen.
 */
@Component({
  selector: 'app-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <view class="button" [flatten]="false" accessibility-label="Show overlay" (tap)="show()">
        <text class="button-label">Show overlay</text>
      </view>
      <text class="line" [flatten]="false">Shown {{ shows() }}, closed {{ closes() }}</text>
      @if (mounted()) {
        <overlay class="overlay" [level]="2" [visible]="visible()" (showoverlay)="onShow()" (requestclose)="close()">
          <view class="overlay-backdrop" [flatten]="false" (tap)="close()">
            <view class="overlay-card" [flatten]="false" (catchtap)="keep()">
              <text class="line" [flatten]="false">In the overlay</text>
              <view class="button" [flatten]="false" accessibility-label="Close overlay" (tap)="close()">
                <text class="button-label">Close overlay</text>
              </view>
            </view>
          </view>
        </overlay>
      }
    </view>
  `,
})
export class OverlayComponent {
  protected readonly mounted = signal(false);
  protected readonly visible = signal(false);
  protected readonly shows = signal(0);
  protected readonly closes = signal(0);

  protected show(): void {
    this.mounted.set(true);
    setTimeout(() => this.visible.set(true), 50);
  }

  protected onShow(): void {
    this.shows.update((n) => n + 1);
  }

  protected close(): void {
    if (!this.visible()) return;
    this.visible.set(false);
    this.closes.update((n) => n + 1);
    setTimeout(() => this.mounted.set(false), 200);
  }

  /** `catchtap` on the card keeps its taps from the backdrop. */
  protected keep(): void {}
}
