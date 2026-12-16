import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { backgroundFunction, LynxEnter, LynxLeave, LynxMainThread, mainThreadRef, runOnMainThread } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { mainThreadLynx, runOnBackground, type MainThreadElement, type MainThreadTouchEvent, type WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { lockPageScroll } from '../shared/page-scroll.js';
import { color, num, sceneAt } from './timeline.js';

/** Clip length, seconds. */
const LENGTH = 20;
/** Scrubber track width, px: the touch's x over this is the seek position. */
const TRACK = 206;
const SCENE_STARTS = [0, 3.5, 7.5, 11.5, 15, 17.5];
const SCENES = ['Morning on the hill', 'Off for a walk', 'The sun goes down', 'Home at last', 'Lights on', 'Good night'];
const IDS = ['day', 'sunset', 'sun', 'moon', 'stars', 'dim', 'hero', 'arm', 'birds', 'window', 'glow', 'smoke', 'fill'] as const;

/**
 * A 20-second cartoon. One Main-Thread loop owns the clock: every frame it samples
 * the timeline (sky, sun, moon, the walk, the window) and writes styles straight
 * onto the elements, so play, pause and scrubbing never wait for the Background
 * Thread. The small loops that don't depend on the story (blinking, twinkling,
 * wings, smoke) are plain CSS keyframes. The Background Thread only hears about
 * scene changes, and crossfades the caption with lynxEnter / lynxLeave.
 */
@Component({
  selector: 's-cartoon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxEnter, LynxLeave],
  template: `
    <demo-page title="Cartoon clip" family="Showcase">
      <demo-case
        title="A walk home"
        note="One Main-Thread clock drives the story (sky, sun, moon, the walk, the lights) through setStyleProperty; CSS keyframes run the loops (blink, twinkle, wings, smoke); the caption crossfades from the Background Thread. Tap the bar to scrub."
        status="test"
      >
        <view class="cc-stage">
          <view class="cc-layer cc-night"></view>
          <view id="cc-sunset" class="cc-layer cc-sunset"></view>
          <view id="cc-day" class="cc-layer cc-day"></view>
          <view id="cc-stars" class="cc-layer cc-stars">
            @for (s of stars; track $index) {
              <view class="cc-star" [style.left]="s.x + 'px'" [style.top]="s.y + 'px'" [style.animation-delay]="s.delay + 'ms'"></view>
            }
          </view>
          <view id="cc-moon" class="cc-moon"><view class="cc-moon-bite"></view></view>
          <view id="cc-sun" class="cc-sun"><view class="cc-sun-core"></view></view>
          <svg class="cc-hills cc-hills-far" [content]="farHills"></svg>
          <svg class="cc-hills cc-hills-near" [content]="nearHills"></svg>

          <view class="cc-house">
            <view class="cc-chimney"></view>
            <view id="cc-smoke" class="cc-smoke">
              <view class="cc-puff"></view>
              <view class="cc-puff cc-puff-2"></view>
              <view class="cc-puff cc-puff-3"></view>
            </view>
            <view class="cc-roof"></view>
            <view class="cc-wall">
              <view id="cc-window" class="cc-window"></view>
              <view class="cc-door"></view>
            </view>
          </view>

          <view id="cc-hero" class="cc-hero">
            <view class="cc-body">
              <view class="cc-eye"><view class="cc-pupil"></view></view>
              <view class="cc-eye cc-eye-2"><view class="cc-pupil"></view></view>
            </view>
            <view id="cc-arm" class="cc-arm"></view>
            <view class="cc-feet"><view class="cc-foot"></view><view class="cc-foot cc-foot-2"></view></view>
          </view>

          <view id="cc-birds" class="cc-birds">
            @for (b of [0, 1, 2]; track b) {
              <view class="cc-bird" [class.cc-bird-2]="b === 1" [class.cc-bird-3]="b === 2">
                <view class="cc-wing cc-wing-l" [style.animation-delay]="b * 120 + 'ms'"></view>
                <view class="cc-wing cc-wing-r" [style.animation-delay]="b * 120 + 'ms'"></view>
              </view>
            }
          </view>

          <view id="cc-dim" class="cc-layer cc-dim"></view>
          <view id="cc-glow" class="cc-glow"></view>

          @for (s of [scene()]; track s) {
            <view class="cc-caption" lynxEnter="cc-cap-in" lynxLeave="cc-cap-out">
              <text class="cc-caption-text">{{ scenes[s] }}</text>
            </view>
          }
        </view>

        <view class="cc-controls">
          <view class="btn cc-play" [lynxMainThread]="{ tap: toggle }"><text class="btn-label">{{ playing() ? 'Pause' : ended() ? 'Replay' : 'Play' }}</text></view>
          <view class="cc-track" [lynxMainThread]="{ touchstart: seek, touchmove: seek, touchend: seekEnd, touchcancel: seekEnd }">
            <view id="cc-fill" class="cc-fill" [user-interaction-enabled]="false"></view>
          </view>
        </view>
        <text class="mono">{{ clock() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class ShowcaseCartoonDemo {
  protected readonly scenes = SCENES;
  protected readonly scene = signal(0);
  protected readonly playing = signal(false);
  protected readonly ended = signal(false);
  protected readonly clock = signal(`0.0 s / ${LENGTH} s`);
  protected readonly stars = Array.from({ length: 16 }, (_, i) => ({
    x: (i * 53 + 17) % 290,
    y: (i * 37 + 9) % 110,
    delay: (i * 230) % 1800,
  }));
  protected readonly farHills =
    '<svg viewBox="0 0 300 110" xmlns="http://www.w3.org/2000/svg"><path d="M0 60 C 50 20, 90 20, 140 55 C 180 80, 220 30, 300 45 L 300 110 L 0 110 Z" fill="#2a9d8f"/></svg>';
  protected readonly nearHills =
    '<svg viewBox="0 0 300 80" xmlns="http://www.w3.org/2000/svg"><path d="M0 40 C 60 10, 120 30, 170 28 C 220 26, 260 12, 300 22 L 300 80 L 0 80 Z" fill="#264653"/></svg>';

  /** Seconds into the clip. */
  private readonly t = mainThreadRef(0);
  private readonly timer = mainThreadRef(0);
  private readonly lastTick = mainThreadRef(0);
  private readonly lastScene = mainThreadRef(-1);
  private readonly els = mainThreadRef<Record<string, MainThreadElement | null> | null>(null);

  private readonly reportScene = backgroundFunction((index: number) => this.scene.set(index));
  private readonly reportState = backgroundFunction((playing: boolean, ended: boolean) => {
    this.playing.set(playing);
    this.ended.set(ended);
  });
  private readonly reportClock = backgroundFunction((seconds: number) => this.clock.set(`${seconds.toFixed(1)} s / ${LENGTH} s`));

  constructor() {
    // Start on its own once the screen has slid in.
    const start = setTimeout(() => void runOnMainThread(this.toggle)(), 450);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(start);
      void runOnMainThread(this.stop)();
    });
  }

  /** Writes every track at `t`. */
  render(t: number): void {
    'main thread';
    let els = this.els.current;
    if (!els) {
      els = {};
      for (const id of IDS) els[id] = mainThreadLynx.querySelector(`#cc-${id}`);
      this.els.current = els;
    }
    const set = (id: string, name: string, value: string) => els![id]?.setStyleProperty(name, value);

    set('day', 'opacity', num([[0, 1], [7, 1], [11, 0]], t).toFixed(3));
    set('sunset', 'opacity', num([[6, 0], [9, 1], [11.5, 1], [13.5, 0]], t).toFixed(3));
    set('sun', 'transform', `translate(${num([[0, 0], [11, 170]], t).toFixed(1)}px, ${num([[0, 0], [5, -6], [11, 120]], t).toFixed(1)}px)`);
    set('moon', 'transform', `translateY(${num([[12, 110], [17, 0]], t).toFixed(1)}px)`);
    set('moon', 'opacity', num([[12, 0], [13, 1]], t).toFixed(3));
    set('stars', 'opacity', num([[12, 0], [15, 1]], t).toFixed(3));
    set('dim', 'opacity', num([[8, 0], [13, 0.55]], t).toFixed(3));

    // The walk: a steady pace, a bob on every step, then into the house.
    const walking = t > 1 && t < 11.5;
    const x = num([[1, -40], [11.5, 178]], t, false) + num([[14, 0], [15, 26]], t);
    const bob = walking ? -Math.abs(Math.sin((t - 1) * Math.PI * 3)) * 5 : 0;
    const shrink = num([[14, 1], [15, 0.35]], t);
    set('hero', 'transform', `translate(${x.toFixed(1)}px, ${bob.toFixed(1)}px) scale(${shrink.toFixed(3)})`);
    set('hero', 'opacity', num([[14.2, 1], [15, 0]], t).toFixed(3));
    const waving = t > 11.8 && t < 13.8;
    set('arm', 'transform', `rotate(${waving ? (-140 + Math.sin((t - 11.8) * Math.PI * 4) * 25).toFixed(1) : '0'}deg)`);

    set('birds', 'transform', `translate(${num([[2, -70], [10, 330]], t, false).toFixed(1)}px, ${(Math.sin(t * 2) * 6).toFixed(1)}px)`);
    set('window', 'background-color', color([[15, '#1b2a4a'], [15.6, '#ffd166']], t));
    set('glow', 'opacity', num([[15, 0], [15.8, 0.3]], t).toFixed(3));
    set('smoke', 'opacity', num([[16, 0], [17, 1]], t).toFixed(3));
    set('fill', 'width', `${((t / LENGTH) * 100).toFixed(2)}%`);

    const scene = sceneAt(SCENE_STARTS, t);
    if (scene !== this.lastScene.current) {
      this.lastScene.current = scene;
      void runOnBackground(this.reportScene)(scene);
    }
  }

  readonly toggle = () => {
    'main thread';
    if (this.timer.current) {
      this.stop();
      void runOnBackground(this.reportState)(false, false);
      return;
    }
    if (this.t.current >= LENGTH) this.t.current = 0;
    this.lastTick.current = Date.now();
    void runOnBackground(this.reportState)(true, false);
    let frames = 0;
    const step = () => {
      const now = Date.now();
      this.t.current = Math.min(LENGTH, this.t.current + (now - this.lastTick.current) / 1000);
      this.lastTick.current = now;
      this.render(this.t.current);
      // The clock text is a Background-Thread signal: a few updates a second is plenty.
      if (++frames % 6 === 0) void runOnBackground(this.reportClock)(this.t.current);
      if (this.t.current >= LENGTH) {
        this.timer.current = 0;
        void runOnBackground(this.reportClock)(LENGTH);
        void runOnBackground(this.reportState)(false, true);
        return;
      }
      this.timer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
  };

  readonly stop = () => {
    'main thread';
    if (this.timer.current) clearTimeout(this.timer.current);
    this.timer.current = 0;
  };

  readonly seek = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    const x = ctx.event.touches[0]?.x ?? 0;
    this.t.current = Math.max(0, Math.min(LENGTH, (x / TRACK) * LENGTH));
    this.lastTick.current = Date.now();
    this.render(this.t.current);
    void runOnBackground(this.reportClock)(this.t.current);
    if (!this.timer.current) void runOnBackground(this.reportState)(false, false);
  };

  readonly seekEnd = () => {
    'main thread';
    lockPageScroll(false);
  };
}
