import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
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
 * are ordinary 'main thread' functions. mini works as it is; the full API needs an
 * element shaped like ReactLynx's MainThread.Element.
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

      <demo-case title="full animate(): the ng-lynx handle" note="animate(handle, { x: 200 }, { type: 'spring' }). Motion spots a Main-Thread element by an element field, which ng-lynx keeps private, so it animates the handle as a plain object: the promise resolves at once and nothing moves." status="no">
        <view class="lm-track"><view class="lm-ball lm-ball-2" [lynxMainThreadRef]="ball2"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springHandle }"><text class="btn-label">Spring</text></view></view>
      </demo-case>

      <demo-case title="full animate(): a selector" note="animate('#lm-ball-sel', …) finds the ball through the Main-Thread lynx.querySelectorAll and springs it, but Motion's computed-style read gets no native element and the engine reports a FiberGetComputedStyleByKey error." status="partial">
        <view class="lm-track"><view id="lm-ball-sel" class="lm-ball lm-ball-3"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springSelector }"><text class="btn-label">Spring</text></view></view>
      </demo-case>

      <demo-case title="full animate(): a ReactLynx-shaped adapter" note="{ element: native, setStyleProperty, setStyleProperties } is what Motion expects of a ReactLynx MainThread.Element. With it the full API springs cleanly. The native element comes from ng-lynx's private _el today." status="ok">
        <view class="lm-track"><view class="lm-ball lm-ball-4" [lynxMainThreadRef]="ball4"></view></view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: springAdapter }"><text class="btn-label">Spring</text></view></view>
        <text class="mono">{{ fullLog() }}</text>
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
  private readonly out4 = mainThreadRef(false);
  protected readonly ball4 = mainThreadRef<MainThreadElement | null>(null);
  protected readonly miniLog = signal('not run yet');
  protected readonly fullLog = signal('not run yet');
  private readonly reportMini = backgroundFunction((text: string) => this.miniLog.set(text));
  private readonly reportFull = backgroundFunction((text: string) => this.fullLog.set(text));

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

  /** The ng-lynx handle as it is: no `element` field, so Motion sees a plain object. */
  readonly springHandle = () => {
    'main thread';
    this.runFull('handle', this.ball2.current, this.out2);
  };

  /** A selector: Motion looks it up through the Main-Thread `lynx.querySelectorAll`. */
  readonly springSelector = () => {
    'main thread';
    this.runFull('selector', '#lm-ball-sel', this.out3);
  };

  /**
   * What Motion expects of a ReactLynx `MainThread.Element`: the native element
   * under `element`, and style writes. ng-lynx keeps the native element in a
   * private `_el`, so this reaches into it.
   */
  readonly springAdapter = () => {
    'main thread';
    const handle = this.ball4.current;
    const native = handle ? (handle as unknown as { _el: unknown })._el : null;
    const adapter = handle && {
      element: native,
      setStyleProperty: (name: string, value: string) => handle.setStyleProperty(name, value),
      setStyleProperties: (styles: Record<string, string>) => handle.setStyleProperties(styles),
    };
    this.runFull('adapter', adapter, this.out4);
  };

  private runFull(label: string, subject: unknown, out: { current: boolean }): void {
    'main thread';
    const x = out.current ? 0 : 200;
    out.current = !out.current;
    const started = Date.now();
    try {
      if (!subject) throw new Error('no subject');
      const controls = animate(subject as never, { x } as never, { type: 'spring', stiffness: 180, damping: 12 } as never);
      void controls.then(() => runOnBackground(this.reportFull)(`${label}: finished in ${Date.now() - started} ms`));
    } catch (error) {
      void runOnBackground(this.reportFull)(`${label}: threw ${String(error)}`);
    }
  }
}
