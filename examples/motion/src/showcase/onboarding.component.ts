import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { backgroundFunction, LynxEnter, LynxLeave, LynxMainThread, mainThreadRef, runOnMainThread } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { mainThreadLynx, runOnBackground, type MainThreadElement, type MainThreadTouchEvent, type WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { lockPageScroll } from '../shared/page-scroll.js';

/** Page width, px: the stage is fixed so the drag maps 1:1 onto pages. */
const W = 300;
const PAGES = 3;
/** How far each layer travels against the drag, as a share of the page width. */
const DEPTH = [0.15, 0.45, 0.8];

interface Page {
  title: string;
  text: string;
  bg: string;
  blob: string;
  hero: string;
  bits: string[];
}

/**
 * Onboarding pages. A horizontal drag moves the pages under the finger on the
 * Main Thread; each page's three layers move at their own depth against the drag
 * (parallax), the dots stretch and fill as the offset passes them, and on release
 * a spring settles on the nearest page (or the next one, after a flick). Only the
 * settled page number reaches the Background Thread, which swaps the button and
 * starts that page's entrance (bars grow, the badge pops in).
 */
@Component({
  selector: 's-onboarding',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread, LynxEnter, LynxLeave],
  template: `
    <demo-page title="Onboarding" family="Showcase">
      <demo-case
        title="Swipe through three pages"
        note="Drag sideways or flick. Pages follow the finger on the Main Thread; three layers per page move at different depths; the dots stretch with the offset; release springs to a page. The Background Thread hears the settled page only."
        status="test"
      >
        <view class="ob-stage" [lynxMainThread]="{ touchstart: grab, touchmove: drag, touchend: release, touchcancel: release }">
          <view id="ob-row" class="ob-row">
            @for (p of pages; track $index; let i = $index) {
              <view class="ob-page" [style.background-color]="p.bg">
                <view [id]="'ob-l0-' + i" class="ob-blob" [style.background-color]="p.blob"></view>
                <view [id]="'ob-l1-' + i" class="ob-hero"><text class="ob-hero-text">{{ p.hero }}</text></view>
                <view [id]="'ob-l2-' + i" class="ob-bits">
                  @for (b of p.bits; track $index; let j = $index) {
                    <text class="ob-bit ob-bit-{{ j }}">{{ b }}</text>
                  }
                </view>
                @if (i === 1) {
                  <view class="ob-chart">
                    @for (h of bars; track $index; let j = $index) {
                      <view class="ob-bar" [style.height]="(page() === 1 ? h : 4) + 'px'" [style.transition-delay]="j * 70 + 'ms'"></view>
                    }
                  </view>
                }
                @if (i === 2 && page() === 2) {
                  <view class="ob-badge" lynxEnter="ob-badge-in"><text class="ob-badge-text">★ 1</text></view>
                }
                <text class="ob-title">{{ p.title }}</text>
                <text class="ob-text">{{ p.text }}</text>
              </view>
            }
          </view>
        </view>

        <view class="ob-footer">
          <view class="ob-dots">
            @for (p of pages; track $index; let i = $index) {
              <view [id]="'ob-dot-' + i" class="ob-dot" [class.ob-dot-first]="i === 0"></view>
            }
          </view>
          @for (label of [page() === pages.length - 1 ? 'Get started' : 'Next']; track label) {
            <view class="ob-next" lynxEnter="ob-next-in" [lynxMainThread]="{ tap: next }">
              <text class="ob-next-text">{{ label }}</text>
            </view>
          }
        </view>
        <text class="mono">settled page {{ page() + 1 }} of {{ pages.length }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class ShowcaseOnboardingDemo {
  protected readonly pages: Page[] = [
    { title: 'Plan the week', text: 'Drop tasks on the days that suit you.', bg: '#1d3557', blob: '#457b9d', hero: '🗓️', bits: ['✏️', '📌', '⏰'] },
    { title: 'See it grow', text: 'Every finished task fills the chart.', bg: '#2b2d42', blob: '#8d99ae', hero: '📈', bits: ['✅', '✅', '✨'] },
    { title: 'Celebrate', text: 'Streaks earn stars. Ready?', bg: '#3d1d57', blob: '#9d4edd', hero: '🏆', bits: ['🎉', '⭐', '🎊'] },
  ];
  protected readonly bars = [26, 44, 32, 60, 48, 72];
  protected readonly page = signal(0);

  /** The row's offset, px: 0 on page one, W on page two, … */
  private readonly offset = mainThreadRef(0);
  private readonly velocity = mainThreadRef(0);
  private readonly startX = mainThreadRef(0);
  private readonly startOffset = mainThreadRef(0);
  private readonly samples = mainThreadRef<number[][]>([]);
  private readonly timer = mainThreadRef(0);
  private readonly settled = mainThreadRef(0);
  private readonly els = mainThreadRef<Record<string, MainThreadElement | null> | null>(null);

  private readonly reportPage = backgroundFunction((page: number) => this.page.set(page));

  constructor() {
    // Paint the dots for page one.
    setTimeout(() => void runOnMainThread(this.paint)(), 100);
  }

  render(offset: number): void {
    'main thread';
    let els = this.els.current;
    if (!els) {
      els = { row: mainThreadLynx.querySelector('#ob-row') };
      for (let i = 0; i < PAGES; i++) {
        els[`dot${i}`] = mainThreadLynx.querySelector(`#ob-dot-${i}`);
        for (let l = 0; l < 3; l++) els[`l${l}-${i}`] = mainThreadLynx.querySelector(`#ob-l${l}-${i}`);
      }
      this.els.current = els;
    }
    els['row']?.setStyleProperty('transform', `translateX(${(-offset).toFixed(1)}px)`);
    const at = offset / W;
    for (let i = 0; i < PAGES; i++) {
      // -1 … 1: how far this page is from the centre of the stage.
      const p = Math.max(-1.5, Math.min(1.5, i - at));
      for (let l = 0; l < 3; l++) {
        const dx = p * DEPTH[l]! * W;
        const extra = l === 1 ? ` rotate(${(p * 18).toFixed(1)}deg) scale(${(1 - Math.min(1, Math.abs(p)) * 0.25).toFixed(3)})` : '';
        els[`l${l}-${i}`]?.setStyleProperty('transform', `translateX(${dx.toFixed(1)}px)${extra}`);
      }
      const near = Math.max(0, 1 - Math.abs(i - at));
      els[`dot${i}`]?.setStyleProperty('width', `${(8 + 18 * near).toFixed(1)}px`);
      els[`dot${i}`]?.setStyleProperty('opacity', (0.35 + 0.65 * near).toFixed(3));
    }
  }

  readonly paint = () => {
    'main thread';
    this.render(this.offset.current);
  };

  readonly grab = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    lockPageScroll(true);
    if (this.timer.current) clearTimeout(this.timer.current);
    this.timer.current = 0;
    const x = ctx.event.touches[0]!.clientX;
    this.startX.current = x;
    this.startOffset.current = this.offset.current;
    this.samples.current = [[Date.now(), x]];
  };

  readonly drag = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread';
    const x = ctx.event.touches[0]!.clientX;
    let offset = this.startOffset.current - (x - this.startX.current);
    // Rubber band past the first and last page.
    const max = (PAGES - 1) * W;
    if (offset < 0) offset = offset * 0.35;
    if (offset > max) offset = max + (offset - max) * 0.35;
    this.offset.current = offset;
    const samples = this.samples.current;
    samples.push([Date.now(), x]);
    if (samples.length > 5) samples.shift();
    this.render(offset);
  };

  readonly release = () => {
    'main thread';
    lockPageScroll(false);
    const samples = this.samples.current;
    const first = samples[0]!;
    const last = samples[samples.length - 1]!;
    const dt = Math.max(1, last[0]! - first[0]!);
    // Finger velocity, px/s; the row moves the other way.
    const v = ((last[1]! - first[1]!) / dt) * 1000;
    let target = Math.round(this.offset.current / W);
    if (Math.abs(v) > 500) target = this.settled.current + (v < 0 ? 1 : -1);
    this.settle(Math.max(0, Math.min(PAGES - 1, target)), -v);
  };

  readonly next = () => {
    'main thread';
    this.settle(this.settled.current + 1 < PAGES ? this.settled.current + 1 : 0, 0);
  };

  /** A spring from the current offset to `page`, starting at `velocity` px/s. */
  settle(page: number, velocity: number): void {
    'main thread';
    if (this.timer.current) clearTimeout(this.timer.current);
    const goal = page * W;
    let x = this.offset.current;
    let v = velocity;
    const step = () => {
      const dt = 0.016;
      v += (-260 * (x - goal) - 26 * v) * dt;
      x += v * dt;
      this.offset.current = x;
      this.render(x);
      if (Math.abs(x - goal) < 0.5 && Math.abs(v) < 5) {
        this.offset.current = goal;
        this.render(goal);
        this.timer.current = 0;
        return;
      }
      this.timer.current = setTimeout(step, 16) as unknown as number;
    };
    step();
    if (page !== this.settled.current) {
      this.settled.current = page;
      void runOnBackground(this.reportPage)(page);
    }
  }
}
