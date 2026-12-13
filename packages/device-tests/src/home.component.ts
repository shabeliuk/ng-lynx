import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { lynxGlobalProps, lynxInitData } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { CATALOG, type Screen } from './catalog.js';

/**
 * Set once the `screen` a flow asked for has been opened, so going back to this page stays here.
 * A reload starts a new runtime and opens it again.
 */
let screenOpened = false;

/**
 * First paint, tap handling, and the way to every other screen.
 *
 * A flow opens a screen directly by adding `?screen=<route>` to the bundle's URL, which Explorer
 * hands over in the global props (flows/shared/open.yaml). It used to scroll this menu and tap,
 * and on a slow CI runner the scroll alone could take longer than its timeout.
 */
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
  protected readonly globalProps = lynxGlobalProps<{ hostNote?: string; screen?: string }>();
  protected readonly catalog = CATALOG;

  constructor() {
    effect(() => {
      const screen = this.globalProps().screen;
      if (!screen || screenOpened) return;
      screenOpened = true;
      void this.router.navigateByUrl(`/${screen}`);
    });
  }

  protected open(screen: Screen): void {
    void this.router.navigateByUrl(screen.link ?? `/${screen.path}`);
  }
}
