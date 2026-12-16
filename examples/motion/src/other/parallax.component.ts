import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import type { MainThreadElement, WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { CLOUD, HILLS, MOON, SUN_CORE } from './svg-art.js';

/**
 * Scroll-linked motion without `animation-timeline: scroll()`: the scroll-view's
 * `scroll` event runs on the Main Thread and moves each layer at its own rate, so
 * the layers keep up with the finger.
 */
@Component({
  selector: 'o-parallax',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="Parallax" family="Other" [scroll]="false">
      <demo-case title="Scroll the card list" note="Sky 0.1×, sun 0.3× (and it sets), clouds 0.5×, hills 0.8×; the title shrinks and fades; a progress bar tracks the scroll." status="test">
        <view class="px-frame">
          <view class="px-sky" [lynxMainThreadRef]="sky"></view>
          <svg class="px-sun" [lynxMainThreadRef]="sun" [content]="sunSvg"></svg>
          <svg class="px-moon" [lynxMainThreadRef]="moon" [content]="moonSvg"></svg>
          <svg class="px-cloud" [lynxMainThreadRef]="cloud" [content]="cloudSvg"></svg>
          <svg class="px-hills" [lynxMainThreadRef]="hills" [content]="hillsSvg"></svg>
          <text class="px-title" [lynxMainThreadRef]="title">Parallax</text>
          <view class="px-progress" [lynxMainThreadRef]="progress"></view>
          <scroll-view class="px-scroll" scroll-orientation="vertical" [lynxMainThread]="{ scroll: onScroll }">
            <view class="px-spacer"></view>
            @for (i of cards; track i) {
              <view class="px-card"><text class="px-card-text">Card {{ i }}</text></view>
            }
          </scroll-view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherParallaxDemo {
  readonly onScroll = (ctx: WorkletContext) => {
    'main thread';
    const { scrollTop, scrollHeight } = (ctx.event as unknown as { detail: { scrollTop: number; scrollHeight: number } }).detail;
    const y = Math.max(0, scrollTop);
    const p = Math.min(1, y / 600);
    this.sky.current?.setStyleProperty('background-color', `rgb(${Math.round(76 - 60 * p)}, ${Math.round(201 - 170 * p)}, ${Math.round(240 - 180 * p)})`);
    this.sun.current?.setStyleProperty('transform', `translateY(${(y * 0.3).toFixed(1)}px)`);
    this.moon.current?.setStyleProperty('transform', `translateY(${(80 - 80 * p).toFixed(1)}px)`);
    this.moon.current?.setStyleProperty('opacity', p.toFixed(2));
    this.cloud.current?.setStyleProperty('transform', `translate(${(-y * 0.2).toFixed(1)}px, ${(-y * 0.5).toFixed(1)}px)`);
    this.hills.current?.setStyleProperty('transform', `translateY(${(-y * 0.8).toFixed(1)}px)`);
    this.title.current?.setStyleProperty('transform', `scale(${(1 - 0.4 * Math.min(1, y / 200)).toFixed(3)})`);
    this.title.current?.setStyleProperty('opacity', (1 - Math.min(1, y / 250)).toFixed(2));
    const max = Math.max(1, scrollHeight - 420);
    this.progress.current?.setStyleProperty('width', `${Math.min(100, (y / max) * 100).toFixed(1)}%`);
  };

  protected readonly sky = mainThreadRef<MainThreadElement | null>(null);
  protected readonly sun = mainThreadRef<MainThreadElement | null>(null);
  protected readonly moon = mainThreadRef<MainThreadElement | null>(null);
  protected readonly cloud = mainThreadRef<MainThreadElement | null>(null);
  protected readonly hills = mainThreadRef<MainThreadElement | null>(null);
  protected readonly title = mainThreadRef<MainThreadElement | null>(null);
  protected readonly progress = mainThreadRef<MainThreadElement | null>(null);
  protected readonly cards = Array.from({ length: 14 }, (_, i) => i + 1);
  protected readonly sunSvg = SUN_CORE;
  protected readonly moonSvg = MOON;
  protected readonly cloudSvg = CLOUD;
  protected readonly hillsSvg = HILLS;
}
