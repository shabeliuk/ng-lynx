import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { mainThreadLynx, runOnBackground, type MainThreadElement, type MainThreadTouchEvent, type WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { lockPageScroll } from '../shared/page-scroll.js';

/**
 * Spring physics integrated per frame on the Main Thread, the way react-spring and
 * framer-motion do it: F = -k·x - c·v, stepped with semi-implicit Euler. Unlike a
 * keyframe spring, it starts from whatever position and velocity the finger left.
 */
@Component({
  selector: 'o-spring',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="Spring physics" family="Other" [scroll]="false">
      <demo-case title="Throw the ball" note="Drag and let go: it keeps your release velocity and springs back to the centre. Pick a spring." status="ok">
        <view class="row">
          <view class="btn" [class.btn-on]="preset() === 'wobbly'" [lynxMainThread]="{ tap: wobbly }" (tap)="preset.set('wobbly')"><text class="btn-label">wobbly</text></view>
          <view class="btn" [class.btn-on]="preset() === 'gentle'" [lynxMainThread]="{ tap: gentle }" (tap)="preset.set('gentle')"><text class="btn-label">gentle</text></view>
          <view class="btn" [class.btn-on]="preset() === 'stiff'" [lynxMainThread]="{ tap: stiff }" (tap)="preset.set('stiff')"><text class="btn-label">stiff</text></view>
          <view class="btn" [class.btn-on]="preset() === 'molasses'" [lynxMainThread]="{ tap: molasses }" (tap)="preset.set('molasses')"><text class="btn-label">molasses</text></view>
        </view>
        <view class="osp-pad">
          <view class="osp-anchor"></view>
          <view
            class="osp-ball"
            [lynxMainThreadRef]="ball"
            [lynxMainThread]="{ touchstart: grab, touchmove: drag, touchend: release, touchcancel: release }"
          ></view>
        </view>
        <text class="mono">release speed {{ speed() }} px/s</text>
      </demo-case>

      <demo-case title="Follow the leader" note="Drag in the box: the first dot follows your finger, each next dot springs after the one before it. The pad's origin is the touch's clientX/Y minus its x/y; the dots set user-interaction-enabled false so the pad is always the target." status="ok">
        <view class="osp-pad osp-chain-pad" [lynxMainThread]="{ touchstart: chainStart, touchmove: chainMove, touchend: chainEnd, touchcancel: chainEnd }">
          @for (i of chain; track i) {
            <view class="osp-chain osp-chain-{{ i }}" [user-interaction-enabled]="false"></view>
          }
        </view>
      </demo-case>

      <demo-case title="Jelly button" note="Press: squash to 0.85 on a stiff spring. Release: spring back with overshoot, scaleX and scaleY out of phase." status="ok">
        <view class="osp-jelly-row">
          <view class="osp-jelly" [lynxMainThreadRef]="jelly" [lynxMainThread]="{ touchstart: press, touchend: unpress, touchcancel: unpress }">
            <text class="osp-jelly-text">Press me</text>
          </view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherSpringDemo {
  /** Runs the spring for `axis` values toward 0 until both are at rest. */
  animateBack(x: number, y: number, vx: number, vy: number): void {
    'main thread';
    const k = this.k.current;
    const c = this.c.current;
    let last = Date.now();
    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      // Sub-steps keep stiff springs stable.
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        vx += (-k * x - c * vx) * h;
        vy += (-k * y - c * vy) * h;
        x += vx * h;
        y += vy * h;
      }
      this.x.current = x;
      this.y.current = y;
      this.ball.current?.setStyleProperty('transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
      const resting = Math.abs(x) < 0.3 && Math.abs(y) < 0.3 && Math.abs(vx) < 5 && Math.abs(vy) < 5;
      if (!resting && this.held.current === false) this.timer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
  }

  readonly grab = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    if (this.timer.current) clearTimeout(this.timer.current);
    this.held.current = true;
    const t = ctx.event.touches[0]!;
    this.offset.current = [t.clientX - this.x.current, t.clientY - this.y.current];
    this.samples.current = [[Date.now(), t.clientX, t.clientY]];
  };

  readonly drag = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    const t = ctx.event.touches[0]!;
    this.x.current = t.clientX - this.offset.current[0]!;
    this.y.current = t.clientY - this.offset.current[1]!;
    this.ball.current?.setStyleProperty('transform', `translate(${this.x.current}px, ${this.y.current}px)`);
    const samples = this.samples.current;
    samples.push([Date.now(), t.clientX, t.clientY]);
    if (samples.length > 5) samples.shift();
  };

  readonly release = () => {
    'main thread';
    lockPageScroll(false);
    this.held.current = false;
    const s = this.samples.current;
    let vx = 0;
    let vy = 0;
    if (s.length > 1) {
      const a = s[0]!;
      const b = s[s.length - 1]!;
      const dt = Math.max(1, b[0]! - a[0]!) / 1000;
      vx = (b[1]! - a[1]!) / dt;
      vy = (b[2]! - a[2]!) / dt;
    }
    void runOnBackground(this.reportSpeed)(Math.round(Math.hypot(vx, vy)));
    this.animateBack(this.x.current, this.y.current, vx, vy);
  };

  readonly wobbly = () => {
    'main thread';
    this.k.current = 180;
    this.c.current = 6;
  };
  readonly gentle = () => {
    'main thread';
    this.k.current = 120;
    this.c.current = 14;
  };
  readonly stiff = () => {
    'main thread';
    this.k.current = 600;
    this.c.current = 40;
  };
  readonly molasses = () => {
    'main thread';
    this.k.current = 40;
    this.c.current = 20;
  };

  readonly chainStart = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    const dots = mainThreadLynx.querySelectorAll('.osp-chain');
    const touch = ctx.event.touches[0]!;
    // A touch's x / y are relative to the pad (the dots don't take touches),
    // client x / y to the screen: their difference is the pad's origin.
    this.chainOrigin.current = [touch.clientX - touch.x, touch.clientY - touch.y];
    this.target.current = [touch.clientX, touch.clientY];
    if (this.chainTimer.current) return;
    const pos = this.chainPos.current;
    const vel = this.chainVel.current;
    const step = () => {
      const origin = this.chainOrigin.current;
      for (let i = 0; i < dots.length; i++) {
        const tx = i === 0 ? this.target.current[0]! - origin[0]! : pos[(i - 1) * 2]!;
        const ty = i === 0 ? this.target.current[1]! - origin[1]! : pos[(i - 1) * 2 + 1]!;
        const k = i === 0 ? 400 : 160;
        const c = i === 0 ? 30 : 12;
        vel[i * 2] = vel[i * 2]! + (k * (tx - pos[i * 2]!) - c * vel[i * 2]!) * 0.016;
        vel[i * 2 + 1] = vel[i * 2 + 1]! + (k * (ty - pos[i * 2 + 1]!) - c * vel[i * 2 + 1]!) * 0.016;
        pos[i * 2] = pos[i * 2]! + vel[i * 2]! * 0.016;
        pos[i * 2 + 1] = pos[i * 2 + 1]! + vel[i * 2 + 1]! * 0.016;
        dots[i]!.setStyleProperty('transform', `translate(${pos[i * 2]!.toFixed(1)}px, ${pos[i * 2 + 1]!.toFixed(1)}px)`);
      }
      this.chainTimer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
  };

  readonly chainMove = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    this.target.current = [ctx.event.touches[0]!.clientX, ctx.event.touches[0]!.clientY];
  };

  readonly chainEnd = () => {
    'main thread';
    lockPageScroll(false);
    // Let the chain settle for a second, then stop the loop.
    setTimeout(() => {
      if (this.chainTimer.current) clearTimeout(this.chainTimer.current);
      this.chainTimer.current = 0;
    }, 1500);
  };

  springScale(to: number, k: number, c: number): void {
    'main thread';
    if (this.jellyTimer.current) clearTimeout(this.jellyTimer.current);
    let s = this.jellyS.current;
    let v = this.jellyV.current;
    const step = () => {
      for (let i = 0; i < 4; i++) {
        v += (-k * (s - to) - c * v) * 0.004;
        s += v * 0.004;
      }
      this.jellyS.current = s;
      this.jellyV.current = v;
      // scaleY lags scaleX: the wobble reads as jelly.
      const sy = to + (s - to) * -0.8;
      this.jelly.current?.setStyleProperty('transform', `scale(${s.toFixed(3)}, ${(s === to ? to : sy).toFixed(3)})`);
      if (Math.abs(s - to) > 0.001 || Math.abs(v) > 0.01) this.jellyTimer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
  }

  readonly press = () => {
    'main thread';
    this.springScale(0.85, 900, 30);
  };

  readonly unpress = () => {
    'main thread';
    this.springScale(1, 300, 8);
  };

  protected readonly ball = mainThreadRef<MainThreadElement | null>(null);
  protected readonly jelly = mainThreadRef<MainThreadElement | null>(null);
  private readonly x = mainThreadRef(0);
  private readonly y = mainThreadRef(0);
  private readonly k = mainThreadRef(180);
  private readonly c = mainThreadRef(6);
  private readonly held = mainThreadRef(false);
  private readonly timer = mainThreadRef(0);
  private readonly offset = mainThreadRef<number[]>([0, 0]);
  private readonly samples = mainThreadRef<number[][]>([]);
  private readonly target = mainThreadRef<number[]>([0, 0]);
  private readonly chainTimer = mainThreadRef(0);
  /** Where the dots sit before the first drag: stacked 40px into the pad. */
  private readonly chainPos = mainThreadRef<number[]>(Array.from({ length: 12 }, () => 40));
  private readonly chainVel = mainThreadRef<number[]>([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  private readonly chainOrigin = mainThreadRef<number[]>([0, 0]);
  private readonly jellyS = mainThreadRef(1);
  private readonly jellyV = mainThreadRef(0);
  private readonly jellyTimer = mainThreadRef(0);
  protected readonly chain = [0, 1, 2, 3, 4, 5];
  protected readonly preset = signal('wobbly');
  protected readonly speed = signal('—');
  private readonly reportSpeed = backgroundFunction((v: number) => this.speed.set(String(v)));
}
