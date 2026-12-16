import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, type BackgroundFunctionHandle, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { runOnBackground, type MainThreadElement } from 'ng-lynx/worklet';
import { animate as miniAnimate } from '@lynx-js/motion/mini';
import { animate } from '@lynx-js/motion';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * @lynx-js/motion, Lynx's port of Motion, called from ng-lynx 'main thread'
 * functions. The package is written for ReactLynx: its own files carry
 * 'main thread' directives and a `runtime: "shared"` import attribute that the
 * ReactLynx toolchain compiles. The ng-lynx build compiles them too, since they
 * are ordinary 'main thread' functions. mini works as it is, and the full API
 * takes ng-lynx elements and selectors: ng-lynx's Main-Thread elements expose the
 * native element as `element`, as ReactLynx's MainThread.Element does.
 */
@Component({
  selector: 'l-motion',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="@lynx-js/motion" family="Lynx">
      <demo-case title="mini animate(): a spring into a callback" note="animate(v => …, 1, { type: 'spring' }) from @lynx-js/motion/mini, inside a 'main thread' tap handler; the callback sets translateX. Works as it is: mini never touches an element." status="ok">
        <view class="lm-track"><view class="lm-ball" [lynxMainThreadRef]="ball"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springMini }"><text class="btn-label">Spring</text></view></view>
        <text class="mono">{{ miniLog() }}</text>
      </demo-case>

      <demo-case title="full animate(): an ng-lynx element" note="animate(ref.current, { x: 200 }, { type: 'spring' }), the way the ReactLynx docs use it. Motion finds a Main-Thread element by its element field, which ng-lynx's Main-Thread elements expose. Springs on iOS and Android." status="ok">
        <view class="lm-track"><view class="lm-ball lm-ball-2" [lynxMainThreadRef]="ball2"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springHandle }"><text class="btn-label">Spring</text></view></view>
        <text class="mono">{{ handleLog() }}</text>
      </demo-case>

      <demo-case title="full animate(): a selector" note="animate('#lm-ball-sel', …): Motion looks the ball up through the Main-Thread lynx.querySelectorAll, whose results have the element field too. Springs on iOS and Android, with no engine errors." status="ok">
        <view class="lm-track"><view id="lm-ball-sel" class="lm-ball lm-ball-3"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springSelector }"><text class="btn-label">Spring</text></view></view>
        <text class="mono">{{ selectorLog() }}</text>
      </demo-case>

      <demo-case title="Keyframes on repeat, then stop" note="animate(el, { scale: [1, 1.3, 1], rotate: [0, 90, 0] }, { duration: 1.2, ease: 'easeInOut', repeat: Infinity }), as in Lynx's Motion example; Stop calls the controls' stop(), which holds the pose it reached. Loops and stops on iOS and Android." status="ok">
        <view class="lm-stage"><view class="lm-square" [lynxMainThreadRef]="square"></view></view>
        <view class="row">
          <view class="btn" [lynxMainThread]="{ tap: loopStart }"><text class="btn-label">Loop</text></view>
          <view class="btn" [lynxMainThread]="{ tap: loopStop }"><text class="btn-label">Stop</text></view>
        </view>
        <text class="mono">{{ loopLog() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class LynxMotionLibDemo {
  protected readonly ball = mainThreadRef<MainThreadElement | null>(null);
  protected readonly ball2 = mainThreadRef<MainThreadElement | null>(null);
  private readonly out = mainThreadRef(false);
  private readonly out2 = mainThreadRef(false);
  private readonly out3 = mainThreadRef(false);
  protected readonly square = mainThreadRef<MainThreadElement | null>(null);
  private readonly loop = mainThreadRef<{ stop(): void } | null>(null);
  protected readonly miniLog = signal('not run yet');
  protected readonly handleLog = signal('not run yet');
  protected readonly selectorLog = signal('not run yet');
  protected readonly loopLog = signal('not run yet');
  private readonly reportMini = backgroundFunction((text: string) => this.miniLog.set(text));
  private readonly reportHandle = backgroundFunction((text: string) => this.handleLog.set(text));
  private readonly reportSelector = backgroundFunction((text: string) => this.selectorLog.set(text));
  private readonly reportLoop = backgroundFunction((text: string) => this.loopLog.set(text));

  readonly springMini = () => {
    'main thread';
    const to = this.out.current ? 0 : 1;
    this.out.current = !this.out.current;
    try {
      let frames = 0;
      miniAnimate(
        (v: number) => {
          frames++;
          this.ball.current?.setStyleProperty('transform', `translateX(${(v * 200).toFixed(1)}px)`);
        },
        to,
        { type: 'spring', from: 1 - to, stiffness: 180, damping: 12, onComplete: () => void runOnBackground(this.reportMini)(`done after ${frames} frames`) } as never,
      );
      void runOnBackground(this.reportMini)('started');
    } catch (error) {
      void runOnBackground(this.reportMini)(`threw: ${String(error)}`);
    }
  };

  readonly springHandle = () => {
    'main thread';
    this.runFull(this.reportHandle, this.ball2.current, this.out2);
  };

  readonly springSelector = () => {
    'main thread';
    this.runFull(this.reportSelector, '#lm-ball-sel', this.out3);
  };

  readonly loopStart = () => {
    'main thread';
    this.loop.current?.stop();
    const el = this.square.current;
    if (!el) return;
    try {
      this.loop.current = animate(el as never, { scale: [1, 1.3, 1], rotate: [0, 90, 0] } as never, { duration: 1.2, ease: 'easeInOut', repeat: Infinity } as never);
      void runOnBackground(this.reportLoop)('looping');
    } catch (error) {
      void runOnBackground(this.reportLoop)(`threw ${String(error)}`);
    }
  };

  readonly loopStop = () => {
    'main thread';
    this.loop.current?.stop();
    this.loop.current = null;
    void runOnBackground(this.reportLoop)('stopped where it was');
  };

  private runFull(report: BackgroundFunctionHandle<[text: string], void>, subject: unknown, out: { current: boolean }): void {
    'main thread';
    const x = out.current ? 0 : 200;
    out.current = !out.current;
    const started = Date.now();
    try {
      if (!subject) throw new Error('no subject');
      const controls = animate(subject as never, { x } as never, { type: 'spring', stiffness: 180, damping: 12 } as never);
      void controls.then(() => runOnBackground(report)(`finished in ${Date.now() - started} ms`));
    } catch (error) {
      void runOnBackground(report)(`threw ${String(error)}`);
    }
  }
}
