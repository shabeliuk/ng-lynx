import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/** In a file of its own, which the app fetches the first time someone opens this page. */
@Component({
  selector: 'app-lazy',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'demo-body' },
  template: `
    <view class="demo-card">
      <text class="demo-heading">This page wasn't in the app you opened</text>
      <text class="demo-text">It was loaded via loadComponent when you tapped the tab. Rarely used pages can wait like this, so the app starts with less.</text>
    </view>
  `,
})
export class LazyComponent {}
