import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { lynxTween, mainThreadLynx, runOnBackground, type MainThreadElement, type MainThreadTouchEvent, type WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { lockPageScroll } from '../shared/page-scroll.js';

interface Card {
  id: number;
  emoji: string;
  name: string;
  color: string;
}

const DECK: Omit<Card, 'id'>[] = [
  { emoji: '🦊', name: 'Fox', color: '#f3722c' },
  { emoji: '🐼', name: 'Panda', color: '#577590' },
  { emoji: '🦁', name: 'Lion', color: '#f9c74f' },
  { emoji: '🐸', name: 'Frog', color: '#90be6d' },
  { emoji: '🐙', name: 'Octopus', color: '#f94144' },
  { emoji: '🐧', name: 'Penguin', color: '#277da1' },
];

/**
 * A swipe-card stack: the top card follows the finger on the Main Thread, tilting
 * with the drag; the card behind grows as it gets ready. Let go past the threshold
 * and it flies off (then the Background Thread drops it); short of it, it springs
 * back.
 */
@Component({
  selector: 'o-swipe',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-page title="Swipe cards" family="Other" [scroll]="false">
      <demo-case title="Like or nope" note="Drag the top card sideways. Past 110px it's thrown; otherwise it springs back." status="test">
        <view class="sw-stage">
          @for (card of stack(); track card.id; let i = $index) {
            @if (i < 3) {
              @if (i === 0) {
                <view
                  class="sw-card sw-top"
                  [style.background-color]="card.color"
                  [lynxMainThreadRef]="top"
                  [lynxMainThread]="{ touchstart: grab, touchmove: drag, touchend: release, touchcancel: release }"
                >
                  <text class="sw-emoji">{{ card.emoji }}</text>
                  <text class="sw-name">{{ card.name }}</text>
                  <text class="sw-stamp sw-like" [lynxMainThreadRef]="like">LIKE</text>
                  <text class="sw-stamp sw-nope" [lynxMainThreadRef]="nope">NOPE</text>
                </view>
              } @else {
                <view class="sw-card sw-under sw-under-{{ i }}" [style.background-color]="card.color">
                  <text class="sw-emoji">{{ card.emoji }}</text>
                  <text class="sw-name">{{ card.name }}</text>
                </view>
              }
            }
          }
        </view>
        <text class="mono">{{ log() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class OtherSwipeDemo {
  readonly grab = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    this.startX.current = ctx.event.touches[0]!.clientX;
    this.dx.current = 0;
  };

  readonly drag = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    const dx = ctx.event.touches[0]!.clientX - this.startX.current;
    this.dx.current = dx;
    this.place(dx);
  };

  place(dx: number): void {
    'main thread';
    this.top.current?.setStyleProperty('transform', `translateX(${dx.toFixed(1)}px) rotate(${(dx / 18).toFixed(2)}deg)`);
    this.like.current?.setStyleProperty('opacity', Math.max(0, Math.min(1, dx / 100)).toFixed(2));
    this.nope.current?.setStyleProperty('opacity', Math.max(0, Math.min(1, -dx / 100)).toFixed(2));
    const next = mainThreadLynx.querySelector('.sw-under-1');
    const k = Math.min(1, Math.abs(dx) / 110);
    next?.setStyleProperty('transform', `scale(${(0.94 + 0.06 * k).toFixed(3)}) translateY(${(14 - 14 * k).toFixed(1)}px)`);
  }

  readonly release = () => {
    'main thread';
    lockPageScroll(false);
    const dx = this.dx.current;
    if (Math.abs(dx) > 110) {
      const to = Math.sign(dx) * 500;
      lynxTween({
        from: dx,
        to,
        duration: 300,
        easing: (t) => t * (2 - t),
        onUpdate: (x) => this.place(x),
        onFinish: () => void runOnBackground(this.swiped)(dx > 0 ? 'like' : 'nope'),
      });
    } else {
      lynxTween({
        from: dx,
        to: 0,
        duration: 600,
        easing: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
        onUpdate: (x) => this.place(x),
      });
    }
  };

  protected readonly top = mainThreadRef<MainThreadElement | null>(null);
  protected readonly like = mainThreadRef<MainThreadElement | null>(null);
  protected readonly nope = mainThreadRef<MainThreadElement | null>(null);
  private readonly startX = mainThreadRef(0);
  private readonly dx = mainThreadRef(0);
  private nextId = 0;
  protected readonly stack = signal<Card[]>(this.deal());
  protected readonly log = signal('swipe the fox');
  private readonly swiped = backgroundFunction((verdict: string) => {
    const [first, ...rest] = this.stack();
    this.log.set(`${first?.name}: ${verdict}`);
    this.stack.set(rest.length < 3 ? [...rest, ...this.deal()] : rest);
  });

  private deal(): Card[] {
    return DECK.map((card) => ({ ...card, id: this.nextId++ }));
  }
}
