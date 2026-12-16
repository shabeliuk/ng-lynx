import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * angular.dev "Stagger", "Parallel animations" and "Disabling an animation".
 * The stagger as written sets `--index` inline and computes
 * `transition-delay: calc(200ms * var(--index))` with `@starting-style`; Lynx drops
 * inline custom properties on a device and has no `@starting-style`, so three ways
 * are shown side by side.
 */
@Component({
  selector: 'a-stagger',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Stagger & parallel" family="Angular">
      <view class="row">
        <view class="toggle-btn" (tap)="refresh()"><text class="toggle-btn-text">Refresh</text></view>
      </view>
      <demo-case title="As written: style=&quot;--index: …&quot; + calc()" note="An enter animation with animation-delay: calc(200ms * var(--index)) and the index set inline. Lynx drops inline custom properties, and the rows fade in together on iOS and Android." status="no">
        @if (show()) {
          <view class="items">
            @for (item of items; track $index) {
              <text class="item stagger-var" style="--index: {{ $index }}">{{ item }}</text>
            }
          </view>
        }
      </demo-case>

      <demo-case title="--index from a class, calc() in the stylesheet" note="Classes .idx-0 … .idx-5 declare --index; the delay is still calc(200ms * var(--index)). The rows still fade in together: calc() with var() doesn't give a delay." status="no">
        @if (show()) {
          <view class="items">
            @for (item of items; track $index) {
              <text class="item stagger-var idx-{{ $index }}">{{ item }}</text>
            }
          </view>
        }
      </demo-case>

      <demo-case title="[style.animation-delay] binding" note="The delay computed in the template: the robust way on Lynx." status="ok">
        @if (show()) {
          <view class="items">
            @for (item of items; track $index) {
              <text class="item stagger-plain" [style.animation-delay]="$index * 200 + 'ms'">{{ item }}</text>
            }
          </view>
        }
      </demo-case>

      <demo-case title="Parallel animations" note="animation: rotate 3s, fade-in 2s — two animations, different lengths, at once." status="ok">
        @if (show()) {
          <view class="target-element"></view>
        }
      </demo-case>

      <demo-case title="Disabling: .no-animation" note=".no-animation { animation: none !important; transition: none !important } comes before the classes it overrides, as in the guide. Lynx ignores !important, so it loses: the spinner keeps turning and the box still glides. The second row declares the same rule later in the file, and it works." status="partial">
        <view class="toggle-btn" (tap)="disabled.set(!disabled())"><text class="toggle-btn-text">{{ disabled() ? 'Enable animations' : 'Disable animations' }}</text></view>
        <view class="row">
          <view class="dis-spinner" [class.no-animation]="disabled()"></view>
          <view class="dis-box" [class.no-animation]="disabled()" [class.dis-box-on]="moved()" (tap)="moved.set(!moved())"><text class="btn-label">tap</text></view>
        </view>
        <text class="label">Second row: the same override as .no-animation-late, declared after the classes it overrides, without !important.</text>
        <view class="row">
          <view class="dis-spinner" [class.no-animation-late]="disabled()"></view>
          <view class="dis-box" [class.no-animation-late]="disabled()" [class.dis-box-on]="moved()" (tap)="moved.set(!moved())"><text class="btn-label">tap</text></view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class AngularStaggerDemo {
  protected readonly show = signal(true);
  protected readonly items = [1, 2, 3, 4, 5, 6];
  protected readonly disabled = signal(false);
  protected readonly moved = signal(false);

  protected refresh(): void {
    this.show.set(false);
    setTimeout(() => this.show.set(true), 10);
  }
}
