import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/** Three slots: one by attribute, one by tag, one for the rest, and a fallback for the footer. */
@Component({
  selector: 'app-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="card" [flatten]="false">
      <view class="card-header" [flatten]="false"><ng-content select="[header]" /></view>
      <view class="card-body" [flatten]="false"><ng-content /></view>
      <view class="card-footer" [flatten]="false">
        <ng-content select="text.footer"><text class="line" [flatten]="false">Default footer</text></ng-content>
      </view>
    </view>
  `,
})
export class CardComponent {}

/** Content projection with named slots, fallback content, `ngProjectAs` and projected reactivity. */
@Component({
  selector: 'app-projection',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, CardComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Projection</text>
      <app-card>
        <text class="line" [flatten]="false">Body text</text>
        <text header class="line" [flatten]="false">Card title {{ name() }}</text>
        @if (extra()) {
          <text class="line" [flatten]="false">Extra body</text>
        }
        <view ngProjectAs="[header]"><text class="line" [flatten]="false">Header via ngProjectAs</text></view>
      </app-card>
      <app-card>
        <text header class="line" [flatten]="false">Second title</text>
        <text class="footer line" [flatten]="false">Given footer</text>
      </app-card>
      <view class="button" [flatten]="false" accessibility-label="Rename" (tap)="name.set('renamed')">
        <text class="button-label">Rename</text>
      </view>
      <view class="button" [flatten]="false" accessibility-label="Show extra" (tap)="extra.set(true)">
        <text class="button-label">Show extra</text>
      </view>
    </view>
  `,
})
export class ProjectionComponent {
  protected readonly name = signal('original');
  protected readonly extra = signal(false);
}
