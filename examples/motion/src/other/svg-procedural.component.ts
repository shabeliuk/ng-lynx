import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { backgroundFunction, LynxMainThread, LynxMainThreadRef, mainThreadRef, runOnMainThread } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { runOnBackground, type MainThreadElement } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { barsSvg, drawSvg, heartPoints, morphSvg, ringSvg } from './svg-shapes.js';

/**
 * Procedural SVG: the picture is rebuilt from numbers every frame and handed to the
 * `<svg>` as new `content`. Line drawing (stroke-dashoffset), shape morphing and a
 * progress ring — driven from the Main Thread (setAttribute in a loop) and, for
 * comparison, from the Background Thread (a signal bound to [content]).
 */
@Component({
  selector: 'o-svg-procedural',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="Procedural SVG" family="Other">
      <demo-case title="Line drawing (Main Thread)" note="stroke-dashoffset from the path length to 0, then a fill. 120-segment heart; content rebuilt each frame." status="ok">
        <svg class="osp-wide" [lynxMainThreadRef]="heart" [content]="heartStart"></svg>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: drawHeart }"><text class="btn-label">Draw</text></view></view>
      </demo-case>

      <demo-case title="Morph circle ↔ star (Main Thread)" note="A 10-point polygon whose inner radius and hue are tweened: the morph SVG can't do with SMIL here. Lynx's SVG doesn't parse hsl() fills (they draw grey), so the hue goes through hslHex()." status="ok">
        <svg class="osp-square" [lynxMainThreadRef]="star" [content]="starStart"></svg>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: morph }"><text class="btn-label">Morph</text></view></view>
      </demo-case>

      <demo-case title="Progress ring: Main Thread vs Background Thread" note="Left: a Main-Thread loop sets content. Right: a 16ms setInterval on the Background Thread updates a signal bound to [content]. Both report frames per second." status="ok">
        <view class="row osp-rings">
          <view class="col osp-ring-col">
            <svg class="osp-ring" [lynxMainThreadRef]="ringMt" [content]="ringStart"></svg>
            <text class="mono">MT {{ mtFps() }} fps</text>
          </view>
          <view class="col osp-ring-col">
            <svg class="osp-ring" [content]="ringBg()"></svg>
            <text class="mono">BG {{ bgFps() }} fps</text>
          </view>
        </view>
        <view class="row">
          <view class="btn" (tap)="startRings()"><text class="btn-label">Run both (4s)</text></view>
        </view>
      </demo-case>

      <demo-case title="Visualiser bars (Main Thread loop)" note="24 bars recomputed each frame into one SVG." status="ok">
        <svg class="osp-bars" [lynxMainThreadRef]="bars" [content]="barsStart"></svg>
        <view class="row">
          <view class="btn" [lynxMainThread]="{ tap: startBars }"><text class="btn-label">Start</text></view>
          <view class="btn" [lynxMainThread]="{ tap: stopBars }"><text class="btn-label">Stop</text></view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherSvgProceduralDemo {
  readonly drawHeart = () => {
    'main thread';
    const { d, length } = heartPoints();
    const start = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / 2000);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this.heart.current?.setAttribute('content', drawSvg(eased, d, length));
      if (p < 1) setTimeout(step, 16);
    };
    step();
  };

  readonly morph = () => {
    'main thread';
    const from = this.starK.current;
    const to = from > 0.5 ? 0 : 1;
    const start = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / 900);
      const eased = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);
      const k = from + (to - from) * eased;
      this.starK.current = k;
      this.star.current?.setAttribute('content', morphSvg(k, 200 + 150 * k));
      if (p < 1) setTimeout(step, 16);
    };
    step();
  };

  readonly runMtRing = () => {
    'main thread';
    const start = Date.now();
    let frames = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / 4000);
      frames++;
      this.ringMt.current?.setAttribute('content', ringSvg(p));
      if (p < 1) setTimeout(step, 16);
      else void runOnBackground(this.reportMt)(Math.round(frames / 4));
    };
    step();
  };

  readonly startBars = () => {
    'main thread';
    if (this.barsTimer.current) return;
    const start = Date.now();
    const step = () => {
      this.bars.current?.setAttribute('content', barsSvg((Date.now() - start) / 1000));
      this.barsTimer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
  };

  readonly stopBars = () => {
    'main thread';
    if (this.barsTimer.current) clearTimeout(this.barsTimer.current);
    this.barsTimer.current = 0;
  };

  protected readonly heart = mainThreadRef<MainThreadElement | null>(null);
  protected readonly star = mainThreadRef<MainThreadElement | null>(null);
  protected readonly ringMt = mainThreadRef<MainThreadElement | null>(null);
  protected readonly bars = mainThreadRef<MainThreadElement | null>(null);
  private readonly starK = mainThreadRef(0);
  private readonly barsTimer = mainThreadRef(0);
  private readonly heartPath = heartPoints();
  protected readonly heartStart = drawSvg(0, this.heartPath.d, this.heartPath.length);
  protected readonly starStart = morphSvg(0, 200);
  protected readonly ringStart = ringSvg(0);
  protected readonly barsStart = barsSvg(0);
  protected readonly ringBg = signal(ringSvg(0));
  protected readonly mtFps = signal('—');
  protected readonly bgFps = signal('—');
  private readonly reportMt = backgroundFunction((fps: number) => this.mtFps.set(String(fps)));
  private bgTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.bgTimer));
  }

  protected startRings(): void {
    // Both at once, so they compete for the same frames.
    void runOnMainThread(this.runMtRing)();
    clearInterval(this.bgTimer);
    const start = Date.now();
    let frames = 0;
    this.bgTimer = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 4000);
      frames++;
      this.ringBg.set(ringSvg(p));
      if (p >= 1) {
        clearInterval(this.bgTimer);
        this.bgFps.set(String(Math.round(frames / 4)));
      }
    }, 16);
  }
}
