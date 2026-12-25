import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import type { Product } from '../products.js';
import { LikeIconComponent } from './like-icon.component.js';

/** One product in the catalogue: its picture in its own shape, a like button, name and price. */
@Component({
  selector: 'app-product-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LikeIconComponent, LYNX_ELEMENTS],
  template: `
    <view class="card">
      <view class="card-picture" [style.aspect-ratio]="product().ratio" [style.background-color]="product().color">
        <text class="card-emoji">{{ product().picture }}</text>
      </view>
      <text class="card-name">{{ product().name }}</text>
      <text class="card-price">\${{ product().price }}</text>
      <app-like-icon class="like-icon" />
    </view>
  `,
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
}
