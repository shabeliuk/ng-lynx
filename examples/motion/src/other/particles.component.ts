import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxMainThread, LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxTouchEvent } from 'ng-lynx/elements';
import { mainThreadLynx } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

interface Spark {
  id: number;
  x: number;
  y: number;
  color: string;
}

const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f72585', '#4cc9f0', '#ffffff'];

/**
 * Particles three ways: one `animate()` per spark with random keyframes (fireworks),
 * a Main-Thread physics loop moving every piece each frame (confetti), and pure CSS
 * with random durations and delays bound per flake (snow).
 */
@Component({
  selector: 'o-particles',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread],
  template: `
    <demo-page title="Particles" family="Other">
      <demo-case title="Fireworks: animate() per spark" note="Tap anywhere in the sky: 28 sparks, each animate() with its own angle, distance, gravity drop and fade. The burst point is the touch's own x / y (relative to the sky); the event's detail.x / y are page coordinates." status="ok">
        <view class="pt-sky" (tap)="burst($event)">
          @for (s of sparks(); track s.id) {
            <view [id]="'spark-' + s.id" class="pt-spark" [style.left]="s.x + 'px'" [style.top]="s.y + 'px'" [style.background-color]="s.color"></view>
          }
          <text class="pt-hint">tap the sky</text>
        </view>
      </demo-case>

      <demo-case title="Confetti: Main-Thread physics" note="40 pieces; one loop applies velocity, gravity, drag and spin to each, every frame." status="ok">
        <view class="pt-confetti-stage">
          @for (i of pieces; track i) {
            <view class="pt-piece" [style.background-color]="colors[i % colors.length]"></view>
          }
        </view>
        <view class="row"><view class="btn" [lynxMainThread]="{ tap: confetti }"><text class="btn-label">🎉 Confetti</text></view></view>
      </demo-case>

      <demo-case title="Snow: CSS only" note="24 flakes share two keyframes; size, x, duration and delay are bound per flake." status="ok">
        <view class="pt-snow-stage">
          @for (f of flakes; track $index) {
            <view
              class="pt-flake"
              [style.left]="f.x + '%'"
              [style.width]="f.size + 'px'"
              [style.height]="f.size + 'px'"
              [style.animation-duration]="f.duration + 's, ' + f.sway + 's'"
              [style.animation-delay]="-f.delay + 's, 0s'"
            ></view>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherParticlesDemo {
  private readonly lynx = inject(LynxObject);
  protected readonly sparks = signal<Spark[]>([]);
  protected readonly colors = COLORS;
  protected readonly pieces = Array.from({ length: 40 }, (_, i) => i);
  protected readonly flakes = Array.from({ length: 24 }, () => ({
    x: Math.random() * 100,
    size: 3 + Math.random() * 6,
    duration: 4 + Math.random() * 5,
    sway: 1.5 + Math.random() * 2,
    delay: Math.random() * 8,
  }));
  private nextId = 0;

  protected burst(event: LynxTouchEvent): void {
    // detail.x / y are page coordinates; a touch's x / y are relative to the
    // element that got the tap: the sky.
    const touch = event.changedTouches?.[0];
    const x = touch?.x ?? 150;
    const y = touch?.y ?? 100;
    const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
    const fresh: Spark[] = Array.from({ length: 28 }, () => ({ id: this.nextId++, x, y, color: Math.random() < 0.3 ? '#ffffff' : color }));
    this.sparks.update((sparks) => [...sparks, ...fresh]);
    setTimeout(() => {
      for (const s of fresh) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 40 + Math.random() * 70;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist;
        this.lynx.getElementById(`spark-${s.id}`)?.animate(
          [
            { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
            { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) scale(1)`, opacity: 1, offset: 0.6 } as never,
            { transform: `translate(${dx}px, ${dy + 30}px) scale(0.3)`, opacity: 0 },
          ],
          { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'forwards', name: `spark-${s.id}` },
        );
      }
    }, 0);
    setTimeout(() => this.sparks.update((sparks) => sparks.filter((s) => !fresh.includes(s))), 1500);
  }

  readonly confetti = () => {
    'main thread';
    const els = mainThreadLynx.querySelectorAll('.pt-piece');
    const state = els.map(() => ({
      x: 150,
      y: 150,
      vx: (Math.random() - 0.5) * 500,
      vy: -300 - Math.random() * 400,
      r: Math.random() * 360,
      vr: (Math.random() - 0.5) * 900,
    }));
    const start = Date.now();
    let last = start;
    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      for (let i = 0; i < els.length; i++) {
        const p = state[i]!;
        p.vy += 900 * dt;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        els[i]!.setStyleProperty('transform', `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.r.toFixed(0)}deg) scaleX(${Math.cos(p.r / 30).toFixed(2)})`);
      }
      if (now - start < 3000) setTimeout(step, 16);
    };
    step();
  };
}
