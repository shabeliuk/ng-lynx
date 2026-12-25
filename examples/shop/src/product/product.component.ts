import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import type { Product } from '../products.js';
import { SwiperComponent, type SwiperItem } from '../swiper/swiper.component.js';
import { easeInOut } from '../swiper/swiper.mt.js';

/**
 * The product page. Its pictures follow the finger on the UI thread, and the dots below them are
 * plain Angular, told about each new page from there.
 */
@Component({
  selector: 'app-product',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, SwiperComponent],
  template: `
    <scroll-view class="product-page" scroll-orientation="vertical">
      <app-swiper [data]="pictures()" [easing]="easeInOut" [duration]="300" />
      <view class="product-details">
        <text class="product-price">\${{ product().price }}</text>
        <text class="product-name">{{ product().name }}</text>
        <text class="demo-text">Swipe the pictures, or tap a dot. They follow your finger on the UI thread, whatever the rest of the app is doing.</text>
        <view class="demo-button" (tap)="add.emit()"><text class="demo-button-label">Add to bag</text></view>
        <view class="demo-button demo-quiet" (tap)="back.emit()"><text class="demo-button-label">Back to the shop</text></view>
      </view>
    </scroll-view>
  `,
})
export class ProductComponent {
  readonly product = input.required<Product>();
  readonly add = output<void>();
  readonly back = output<void>();

  protected readonly easeInOut = easeInOut;
  protected readonly pictures = computed<SwiperItem[]>(() => {
    const { color, picture } = this.product();
    return [
      { label: 'Front', picture, color },
      { label: 'Side', picture, color: '#3d5a80' },
      { label: 'Back', picture, color: '#5d576b' },
      { label: 'In use', picture, color: '#4f8a6b' },
    ];
  });
}
