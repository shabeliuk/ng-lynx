import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  lynxAnimate,
  lynxTween,
  runOnBackground,
  type LynxAnimationHandle,
  type MainThreadElement,
  type MainThreadTouchEvent,
  type WorkletContext,
} from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { easeInOutCubic, easeOutBack, easeOutBounce, easeOutCubic, easeOutElastic, linear } from '../shared/easing.js';
import { lockPageScroll } from '../shared/page-scroll.js';

/**
 * Motion computed in JavaScript on the Main Thread: ng-lynx's `lynxAnimate` and
 * `lynxTween` (docs/main-thread/animations.md), a drag that springs back, and a per-frame loop. Nothing
 * here crosses to the Background Thread while it moves.
 */
@Component({
  selector: 'l-mt-tween',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="Main-thread tweens" family="Lynx">
      <demo-case title="lynxAnimate: one number into a style string" note="Fades the card to 0.15 and back over 400ms, from a 'main thread' tap." status="ok">
        <view class="lw-card" [lynxMainThreadRef]="card"><text class="btn-label">Card</text></view>
        <view class="row">
          <view class="btn" [lynxMainThread]="{ tap: fade }"><text class="btn-label">Fade out</text></view>
          <view class="btn" [lynxMainThread]="{ tap: unfade }"><text class="btn-label">Fade in</text></view>
        </view>
      </demo-case>

      <demo-case title="lynxTween with easing functions" note="Each button tweens the ball across with a Penner curve written as a 'main thread' function." status="ok">
        <view class="lw-track"><view class="lw-ball" [lynxMainThreadRef]="ball"></view></view>
        <view class="row">
          <view class="btn" [lynxMainThread]="{ tap: goLinear }"><text class="btn-label">linear</text></view>
          <view class="btn" [lynxMainThread]="{ tap: goCubic }"><text class="btn-label">outCubic</text></view>
          <view class="btn" [lynxMainThread]="{ tap: goInOut }"><text class="btn-label">inOutCubic</text></view>
          <view class="btn" [lynxMainThread]="{ tap: goBack }"><text class="btn-label">outBack</text></view>
          <view class="btn" [lynxMainThread]="{ tap: goElastic }"><text class="btn-label">outElastic</text></view>
          <view class="btn" [lynxMainThread]="{ tap: goBounce }"><text class="btn-label">outBounce</text></view>
        </view>
      </demo-case>

      <demo-case title="Drag, then rubber-band back" note="Touch moves follow the finger with resistance; on release lynxTween eases it home with outElastic. Grab it again to interrupt the return. lockPageScroll() stops the page scrolling while you drag." status="ok">
        <view class="lw-pad">
          <view
            class="lw-puck"
            [lynxMainThreadRef]="puck"
            [lynxMainThread]="{ touchstart: grab, touchmove: drag, touchend: release, touchcancel: release }"
          ><text class="lw-puck-label">drag</text></view>
        </view>
        <text class="mono">released at {{ released() }}</text>
      </demo-case>

      <demo-case title="A per-frame loop (game loop)" note="setTimeout at ~60fps on the Main Thread: three planets orbit, positions from sin/cos each frame." status="ok">
        <view class="lw-orbit-stage">
          <view class="lw-sun"></view>
          <view class="lw-planet lw-p1" [lynxMainThreadRef]="p1"></view>
          <view class="lw-planet lw-p2" [lynxMainThreadRef]="p2"></view>
          <view class="lw-planet lw-p3" [lynxMainThreadRef]="p3"></view>
        </view>
        <view class="row">
          <view class="btn" [lynxMainThread]="{ tap: startLoop }"><text class="btn-label">Start</text></view>
          <view class="btn" [lynxMainThread]="{ tap: stopLoop }"><text class="btn-label">Stop</text></view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxMtTweenDemo {
  readonly fade = () => {
    'main thread';
    if (this.card.current) lynxAnimate(this.card.current, (v) => `opacity: ${v};`, { from: 1, to: 0.15, duration: 400 });
  };

  readonly unfade = () => {
    'main thread';
    if (this.card.current) lynxAnimate(this.card.current, (v) => `opacity: ${v};`, { from: 0.15, to: 1, duration: 400 });
  };

  tweenBall(easing: (t: number) => number): void {
    'main thread';
    const from = this.ballX.current;
    const to = from > 100 ? 0 : 220;
    this.ballTween.current?.cancel();
    this.ballTween.current = lynxTween({
      from,
      to,
      duration: 900,
      easing,
      onUpdate: (x) => {
        this.ballX.current = x;
        this.ball.current?.setStyleProperty('transform', `translateX(${x}px)`);
      },
    });
  }

  readonly goLinear = () => {
    'main thread';
    this.tweenBall(linear);
  };
  readonly goCubic = () => {
    'main thread';
    this.tweenBall(easeOutCubic);
  };
  readonly goInOut = () => {
    'main thread';
    this.tweenBall(easeInOutCubic);
  };
  readonly goBack = () => {
    'main thread';
    this.tweenBall(easeOutBack);
  };
  readonly goElastic = () => {
    'main thread';
    this.tweenBall(easeOutElastic);
  };
  readonly goBounce = () => {
    'main thread';
    this.tweenBall(easeOutBounce);
  };

  readonly grab = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    this.puckTween.current?.cancel();
    const touch = ctx.event.touches[0]!;
    this.grabAt.current = [touch.clientX - this.puckX.current, touch.clientY - this.puckY.current];
    this.puck.current?.setStyleProperty('background-color', '#f72585');
  };

  readonly drag = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    const touch = ctx.event.touches[0]!;
    const rawX = touch.clientX - this.grabAt.current[0]!;
    const rawY = touch.clientY - this.grabAt.current[1]!;
    // Resistance: the further out, the less it follows (a rubber band).
    const resist = (d: number) => Math.sign(d) * 120 * (1 - Math.exp(-Math.abs(d) / 120));
    this.puckX.current = resist(rawX);
    this.puckY.current = resist(rawY);
    this.puck.current?.setStyleProperty('transform', `translate(${this.puckX.current}px, ${this.puckY.current}px)`);
  };

  readonly release = () => {
    'main thread';
    lockPageScroll(false);
    const x0 = this.puckX.current;
    const y0 = this.puckY.current;
    this.puck.current?.setStyleProperty('background-color', '#4361ee');
    void runOnBackground(this.onReleased)(Math.round(Math.hypot(x0, y0)));
    this.puckTween.current = lynxTween({
      from: 1,
      to: 0,
      duration: 900,
      easing: easeOutElastic,
      onUpdate: (k) => {
        this.puckX.current = x0 * k;
        this.puckY.current = y0 * k;
        this.puck.current?.setStyleProperty('transform', `translate(${x0 * k}px, ${y0 * k}px)`);
      },
    });
  };

  readonly startLoop = () => {
    'main thread';
    if (this.loopTimer.current) return;
    const started = Date.now();
    const frame = () => {
      const t = (Date.now() - started) / 1000;
      const place = (el: MainThreadElement | null, r: number, speed: number) => {
        const a = t * speed;
        el?.setStyleProperty('transform', `translate(${(Math.cos(a) * r).toFixed(1)}px, ${(Math.sin(a) * r * 0.45).toFixed(1)}px)`);
      };
      place(this.p1.current, 50, 2.2);
      place(this.p2.current, 90, 1.3);
      place(this.p3.current, 130, 0.7);
      this.loopTimer.current = setTimeout(frame, 16) as unknown as number;
    };
    frame();
  };

  readonly stopLoop = () => {
    'main thread';
    if (this.loopTimer.current) clearTimeout(this.loopTimer.current);
    this.loopTimer.current = 0;
  };

  protected readonly card = mainThreadRef<MainThreadElement | null>(null);
  protected readonly ball = mainThreadRef<MainThreadElement | null>(null);
  protected readonly puck = mainThreadRef<MainThreadElement | null>(null);
  protected readonly p1 = mainThreadRef<MainThreadElement | null>(null);
  protected readonly p2 = mainThreadRef<MainThreadElement | null>(null);
  protected readonly p3 = mainThreadRef<MainThreadElement | null>(null);
  private readonly ballX = mainThreadRef(0);
  private readonly ballTween = mainThreadRef<LynxAnimationHandle | null>(null);
  private readonly puckX = mainThreadRef(0);
  private readonly puckY = mainThreadRef(0);
  private readonly grabAt = mainThreadRef<number[]>([0, 0]);
  private readonly puckTween = mainThreadRef<LynxAnimationHandle | null>(null);
  private readonly loopTimer = mainThreadRef(0);
  protected readonly released = signal('—');
  private readonly onReleased = backgroundFunction((d: number) => this.released.set(`${d}px from home`));
}
