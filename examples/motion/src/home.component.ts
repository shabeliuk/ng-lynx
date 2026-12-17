import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DEMOS, FAMILIES } from './catalog.js';
import { Nav } from './shared/nav.js';

/** Every demo, grouped by family. */
@Component({
  selector: 'motion-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="page">
      <view class="home-header">
        <view class="home-logo">
          <view class="logo-orbit"><view class="logo-dot"></view></view>
          <view class="logo-core"></view>
        </view>
        <view class="home-heading">
          <text class="home-title">Motion Lab</text>
          <text class="home-subtitle">Animation on Lynx with Angular</text>
        </view>
      </view>
      <scroll-view
        class="page-scroll"
        scroll-orientation="vertical"
        [initial-scroll-offset]="nav.homeScrollTop"
        (scroll)="nav.homeScrollTop = $event.detail.scrollTop"
      >
        <view class="page-content">
          @for (family of families; track family.id; let f = $index) {
            <view class="family family-{{ family.id }}">
              <text class="family-title">{{ family.title }}</text>
              <text class="family-blurb">{{ family.blurb }}</text>
            </view>
            @for (demo of demosOf(family.id); track demo.id; let i = $index) {
              <view
                class="menu-item menu-in"
                [style.animation-delay]="(f * 40 + i * 30) + 'ms'"
                (tap)="nav.open(demo.id)"
                [accessibility-element]="true"
                [accessibility-label]="demo.title"
              >
                <text class="menu-title">{{ demo.title }}</text>
                <text class="menu-blurb">{{ demo.blurb }}</text>
              </view>
            }
          }
          <view class="page-end"></view>
        </view>
      </scroll-view>
    </view>
  `,
})
export class Home {
  protected readonly nav = inject(Nav);
  protected readonly families = FAMILIES;

  protected demosOf(family: string) {
    return DEMOS.filter((demo) => demo.family === family);
  }
}
