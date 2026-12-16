import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LynxEnter, LynxLeave } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxLayoutChangeEvent } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

interface Photo {
  id: number;
  color: string;
  title: string;
}

/**
 * angular.dev "Route transition animations" uses `withViewTransitions()`, which
 * calls `document.startViewTransition` — not on Lynx (see Programmatic control).
 * The same effects, built from parts that are:
 * - the app's own screen change (lynxEnter / lynxLeave, every Back you tap);
 * - a shared-axis tab switch whose direction follows the tab order;
 * - a "shared element" open: the tile grows from where it sits into the header,
 *   from its measured layout and a transform transition.
 */
@Component({
  selector: 'a-route',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxEnter, LynxLeave],
  template: `
    <demo-page title="Route transitions" family="Angular">
      <demo-case title="Shared-axis tabs" note="The old tab slides out the way you came from, the new one in from the other side." status="ok">
        <view class="row">
          @for (tab of tabs; track tab; let i = $index) {
            <view class="toggle-btn" [class.tab-on]="tab === current()" (tap)="go(i)"><text class="toggle-btn-text">{{ tab }}</text></view>
          }
        </view>
        <view class="route-stage">
          @for (tab of [current()]; track tab) {
            <view class="route-page" [lynxEnter]="forward() ? 'axis-in-right' : 'axis-in-left'" [lynxLeave]="forward() ? 'axis-out-left' : 'axis-out-right'">
              <text class="route-title">{{ tab }}</text>
              <text class="label">Content of the {{ tab }} page.</text>
            </view>
          }
        </view>
      </demo-case>

      <demo-case title="Shared element (hero) transition" note="Tap a tile: the hero view starts at the tile's place and transitions left/top/width/height to full width; the text fades in after. (layoutchange) gives the size, but its left/top are page-relative on iOS and 0, 0 on Android, so the place comes from the tile's grid index." status="ok">
        <view class="hero-stage">
          <view class="hero-grid">
            @for (photo of photos; track photo.id) {
              <view class="hero-tile" [style.background-color]="photo.color" (layoutchange)="rect(photo.id, $event)" (tap)="open(photo)">
                <text class="hero-tile-text">{{ photo.title }}</text>
              </view>
            }
          </view>
          @if (opened(); as photo) {
            <view
              class="hero-detail"
              [style.background-color]="photo.color"
              [style.left]="expanded() ? '0px' : from().left + 'px'"
              [style.top]="expanded() ? '0px' : from().top + 'px'"
              [style.width]="expanded() ? '100%' : from().width + 'px'"
              [style.height]="expanded() ? '260px' : from().height + 'px'"
              (tap)="close()"
              lynxLeave="hero-out"
            >
              <text class="hero-detail-title" [class.hero-text-on]="expanded()">{{ photo.title }}</text>
              <text class="hero-detail-text" [class.hero-text-on]="expanded()">Tap to close. The tile grew from its place in the grid.</text>
            </view>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class AngularRouteDemo {
  protected readonly tabs = ['Home', 'Search', 'Profile'];
  protected readonly current = signal('Home');
  protected readonly forward = signal(true);
  protected readonly photos: Photo[] = [
    { id: 1, color: '#ef476f', title: 'Coral' },
    { id: 2, color: '#ffd166', title: 'Sun' },
    { id: 3, color: '#06d6a0', title: 'Mint' },
    { id: 4, color: '#118ab2', title: 'Ocean' },
    { id: 5, color: '#8338ec', title: 'Violet' },
    { id: 6, color: '#fb5607', title: 'Ember' },
  ];
  private readonly rects = new Map<number, { left: number; top: number; width: number; height: number }>();
  protected readonly opened = signal<Photo | null>(null);
  protected readonly expanded = signal(false);
  protected readonly from = signal({ left: 0, top: 0, width: 0, height: 0 });

  protected go(index: number): void {
    const was = this.tabs.indexOf(this.current());
    if (index === was) return;
    this.forward.set(index > was);
    this.current.set(this.tabs[index]!);
  }

  /**
   * (layoutchange) gives the tile's size, but its left/top differ by
   * platform: iOS reports them relative to the page, Android reports 0, 0.
   * Neither is relative to the stage, so the place comes from the tile's
   * index in the 3-column grid (each tile is 30% wide with a 1.5% margin).
   */
  protected rect(id: number, event: LynxLayoutChangeEvent): void {
    const { width, height } = event.detail;
    const index = this.photos.findIndex((photo) => photo.id === id);
    const margin = width * 0.05; // 1.5% of the grid, and the tile is 30% of it
    const left = margin + (index % 3) * (width + 2 * margin);
    const top = margin + Math.floor(index / 3) * (height + 2 * margin);
    this.rects.set(id, { left, top, width, height });
  }

  protected open(photo: Photo): void {
    this.from.set(this.rects.get(photo.id) ?? { left: 0, top: 0, width: 100, height: 100 });
    this.expanded.set(false);
    this.opened.set(photo);
    // Next tick: the detail exists at the tile's rect; now let it transition out.
    setTimeout(() => this.expanded.set(true), 30);
  }

  protected close(): void {
    this.expanded.set(false);
    setTimeout(() => this.opened.set(null), 420);
  }
}
