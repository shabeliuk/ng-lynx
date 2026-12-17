import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { LynxEnter, LynxLeave, LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

interface Swatch {
  name: string;
  bg: string;
  item: string;
}

/**
 * A product card with the micro-interactions a shop needs, each from a different
 * tool: the like pop and its burst are animate() calls; the backdrop colour is a
 * CSS transition; the product swap and the toast are lynxEnter / lynxLeave; the
 * quantity and the cart badge roll like odometers (transform transitions); and
 * "add to cart" flies a copy of the product along an arc into the cart with
 * animate() keyframes, then bounces the cart.
 */
@Component({
  selector: 's-product',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxEnter, LynxLeave],
  template: `
    <demo-page title="Product card" family="Showcase">
      <demo-case
        title="Like, pick, add to cart"
        note="Like: animate() pop plus an 8-dot burst. Colour: a background-color transition and a lynxEnter / lynxLeave swap. Quantity and badge: odometer columns. Add to cart: a copy flies along an arc of animate() keyframes into the cart, which bounces."
        status="ok"
      >
        <view class="pc-card">
          <view class="pc-top">
            <text class="pc-brand">RUNWAY</text>
            <view id="pc-cart" class="pc-cart">
              <text class="pc-cart-icon">🛒</text>
              @if (inCart() > 0) {
                <view class="pc-badge" lynxEnter="pc-badge-in">
                  <view class="pc-badge-col">
                    <view class="pc-badge-strip" [style.transform]="'translateY(' + (-(inCart() % 10) * 16) + 'px)'">
                      @for (n of digits; track n) {
                        <text class="pc-badge-digit">{{ n }}</text>
                      }
                    </view>
                  </view>
                </view>
              }
            </view>
          </view>

          <view class="pc-image" [style.background-color]="swatch().bg">
            @for (s of [swatch()]; track s.name) {
              <view class="pc-item" lynxEnter="pc-item-in" lynxLeave="pc-item-out">
                <text class="pc-item-text">{{ s.item }}</text>
              </view>
            }
            <view class="pc-like" (tap)="like()">
              @for (d of burst; track $index; let i = $index) {
                <view [id]="'pc-dot-' + i" class="pc-dot" [style.background-color]="i % 2 ? '#ffd166' : '#ef476f'"></view>
              }
              <text id="pc-heart" class="pc-heart" [class.pc-heart-on]="liked()">{{ liked() ? '♥' : '♡' }}</text>
            </view>
            <view id="pc-ghost" class="pc-ghost"><text class="pc-item-text pc-ghost-text">{{ swatch().item }}</text></view>
          </view>

          <text class="pc-name">Trail runner, {{ swatch().name }}</text>
          <text class="pc-price">$ {{ 89 * qty() }}</text>

          <view class="pc-swatches">
            @for (s of swatches; track s.name) {
              <view class="pc-swatch" [class.pc-swatch-on]="s === swatch()" [style.background-color]="s.bg" (tap)="swatch.set(s)"></view>
            }
          </view>

          <view class="pc-buy">
            <view class="pc-stepper">
              <view class="pc-step" (tap)="step(-1)"><text class="pc-step-text">−</text></view>
              <view class="pc-qty">
                <view class="pc-qty-strip" [style.transform]="'translateY(' + (-qty() * 24) + 'px)'">
                  @for (n of digits; track n) {
                    <text class="pc-qty-digit">{{ n }}</text>
                  }
                </view>
              </view>
              <view class="pc-step" (tap)="step(1)"><text class="pc-step-text">+</text></view>
            </view>
            <view class="pc-add" [class.pc-add-done]="added()" (tap)="add()">
              <text class="pc-add-text">{{ added() ? 'Added ✓' : 'Add to cart' }}</text>
            </view>
          </view>

          @if (toast(); as message) {
            <view class="pc-toast" lynxEnter="pc-toast-in" lynxLeave="pc-toast-out">
              <text class="pc-toast-text">{{ message }}</text>
            </view>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class ShowcaseProductDemo {
  private readonly lynx = inject(LynxObject);
  protected readonly swatches: Swatch[] = [
    { name: 'coral', bg: '#ffb4a2', item: '👟' },
    { name: 'mint', bg: '#b7e4c7', item: '🥾' },
    { name: 'sky', bg: '#a2d2ff', item: '🩴' },
  ];
  protected readonly digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly burst = Array.from({ length: 8 });
  protected readonly swatch = signal(this.swatches[0]!);
  protected readonly liked = signal(false);
  protected readonly qty = signal(1);
  protected readonly inCart = signal(0);
  protected readonly added = signal(false);
  protected readonly toast = signal<string | null>(null);
  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private stamp = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach((timer) => clearTimeout(timer)));
  }

  protected like(): void {
    this.liked.update((on) => !on);
    const name = () => `pc-${++this.stamp}`;
    this.lynx.getElementById('pc-heart')?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(0.6)', offset: 0.25 } as never, { transform: 'scale(1.35)', offset: 0.6 } as never, { transform: 'scale(1)' }],
      { duration: 480, easing: 'ease-out', name: name() },
    );
    if (!this.liked()) return;
    for (let i = 0; i < this.burst.length; i++) {
      const a = (Math.PI * 2 * i) / this.burst.length;
      const dx = Math.cos(a) * 30;
      const dy = Math.sin(a) * 30;
      this.lynx.getElementById(`pc-dot-${i}`)?.animate(
        [
          { transform: 'translate(0px, 0px) scale(0.4)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 1, offset: 0.7 } as never,
          { transform: `translate(${dx * 1.2}px, ${dy * 1.2}px) scale(0.2)`, opacity: 0 },
        ],
        { duration: 520, delay: 80, easing: 'ease-out', fill: 'forwards', name: name() },
      );
    }
  }

  protected step(by: number): void {
    this.qty.update((q) => Math.max(1, Math.min(9, q + by)));
  }

  protected add(): void {
    if (this.added()) return;
    const n = this.qty();
    const name = () => `pc-${++this.stamp}`;
    // The image centre to the cart (top right of the card): up, over, and down in.
    this.lynx.getElementById('pc-ghost')?.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
        { transform: 'translate(40px, -90px) scale(0.8)', opacity: 1, offset: 0.35 } as never,
        { transform: 'translate(90px, -120px) scale(0.55)', opacity: 1, offset: 0.65 } as never,
        { transform: 'translate(118px, -112px) scale(0.25)', opacity: 0.2 },
      ],
      { duration: 700, easing: 'ease-in-out', name: name() },
    );
    this.timers.push(
      setTimeout(() => {
        this.inCart.update((c) => Math.min(9, c + n));
        this.lynx.getElementById('pc-cart')?.animate(
          [{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.3) rotate(-12deg)', offset: 0.4 } as never, { transform: 'scale(0.95) rotate(6deg)', offset: 0.7 } as never, { transform: 'scale(1) rotate(0deg)' }],
          { duration: 450, easing: 'ease-out', name: name() },
        );
      }, 680),
    );
    this.added.set(true);
    this.toast.set(`${n} × ${this.swatch().name} in your cart`);
    this.timers.push(setTimeout(() => this.added.set(false), 1600));
    this.timers.push(setTimeout(() => this.toast.set(null), 2200));
  }
}
