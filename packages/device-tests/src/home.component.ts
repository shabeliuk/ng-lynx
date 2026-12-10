import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { lynxGlobalProps, lynxInitData } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { CATALOG, type Screen } from './catalog.js';

/** First paint, tap handling, and the way to every other screen. */
@Component({
  selector: 'app-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  // The links outgrow a short screen (the Android emulator's), and a plain <view>
  // doesn't scroll, so the flows' scrollUntilVisible had nothing to scroll.
  host: { class: 'fill' },
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
    <view class="page">
      <text class="title" [flatten]="false">Count: {{ count() }}</text>
      <text class="line" [flatten]="false">{{ parity() }}</text>
      <text class="line" [flatten]="false">Init data: {{ initData().mockData }}</text>
      <text class="line" [flatten]="false">Processor: {{ initData().processed }}</text>
      <!-- Only a native host fills these: see examples/genui/ios, HostDataTestHooks. -->
      @if (initData().named) {
        <text class="line" [flatten]="false">Named: {{ initData().named }}</text>
      }
      @if (globalProps().hostNote) {
        <text class="line" [flatten]="false">Global: {{ globalProps().hostNote }}</text>
      }
      <view class="button" [flatten]="false" accessibility-label="Increment" (tap)="count.set(count() + 1)">
        <text class="button-label">Increment</text>
      </view>
      @for (area of catalog; track area.title) {
        <text class="menu-area">{{ area.title }}</text>
        <view class="menu-grid">
          @for (screen of area.screens; track screen.path) {
            <view class="button menu-button" [flatten]="false" [accessibility-label]="screen.label" (tap)="open(screen)">
              <text class="menu-label">{{ screen.label }}</text>
            </view>
          }
        </view>
      }
    </view>
    </scroll-view>
  `,
})
export class HomeComponent {
  private readonly router = inject(Router);
  protected readonly count = signal(0);
  protected readonly parity = computed(() => (this.count() % 2 === 0 ? 'Even' : 'Odd'));
  protected readonly initData = lynxInitData<{ mockData?: string; processed?: string; named?: string }>();
  protected readonly globalProps = lynxGlobalProps<{ hostNote?: string }>();
  protected readonly catalog = CATALOG;

  protected open(screen: Screen): void {
    void this.router.navigateByUrl(screen.link ?? `/${screen.path}`);
  }
}
