import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/** `<svg>` from a string and from a file, and `<blur-view>` (docs/guide/typed-templates.md). */
@Component({
  selector: 'app-graphics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card">
        <text class="demo-heading">A drawing from your data</text>
        <text class="demo-text">&lt;svg&gt; takes its markup from a signal, so charts and icons can follow your state.</text>
        <svg class="drawing" [content]="ring()"></svg>
        <view class="demo-row">
          <view class="demo-button" (tap)="add(10)"><text class="demo-button-label">Add 10%</text></view>
          <view class="demo-button demo-quiet" (tap)="value.set(0)"><text class="demo-button-label">Start again</text></view>
        </view>
        <text class="demo-status">{{ value() }}% done</text>
      </view>

      <view class="demo-card">
        <text class="demo-heading">A drawing from a file</text>
        <text class="demo-text">The same element with a src. Colors have to be fill attributes: Lynx skips a &lt;style&gt; block inside an SVG.</text>
        <svg class="picture" [src]="mountains"></svg>
      </view>

      <view class="demo-card last">
        <text class="demo-heading">Blur what's behind</text>
        <text class="demo-text">&lt;blur-view&gt; is the system's own blur. On iOS 26 it can be glass, which has no radius.</text>
        <!-- flatten off: Android's blur-view blurs a snapshot of its parent's native view, and a
             flattened view has none. -->
        <view class="blur-backdrop" [flatten]="false">
          <text class="blur-backdrop-text">SHARP · EDGES · UNDER · THE · BLUR</text>
          <blur-view class="blur" [blur-radius]="radius()" [blur-effect]="effect()" glass-style="clear">
            <text class="demo-value">On top</text>
          </blur-view>
        </view>
        <view class="demo-row">
          <view class="demo-button demo-quiet" (tap)="blur('4px')"><text class="demo-button-label">Light</text></view>
          <view class="demo-button demo-quiet" (tap)="blur('20px')"><text class="demo-button-label">Heavy</text></view>
          <view class="demo-button demo-quiet" (tap)="effect.set('glass')"><text class="demo-button-label">Glass</text></view>
        </view>
      </view>
    </scroll-view>
  `,
})
export class GraphicsScreen {
  protected readonly value = signal(40);

  /** A progress ring. The viewBox keeps it centered in whatever box it's given. */
  protected readonly ring = computed(() => {
    const length = 2 * Math.PI * 40;
    const done = (length * this.value()) / 100;
    const circle = 'cx="50" cy="50" r="40" fill="none" stroke-width="12"';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      `<circle ${circle} stroke="#232c4d"/>` +
      `<circle ${circle} stroke="#4f8cff" stroke-dasharray="${done.toFixed(1)} ${length.toFixed(1)}" transform="rotate(-90 50 50)"/>` +
      '</svg>'
    );
  });

  /** An engine has no page to resolve a relative address against, so assets need a full one. */
  protected readonly mountains = lynxAssetUrl('media/mountain-range.svg');

  protected readonly radius = signal('10px');
  protected readonly effect = signal<'light' | 'glass'>('light');

  protected add(step: number): void {
    this.value.update((value) => Math.min(100, value + step));
  }

  protected blur(radius: string): void {
    this.effect.set('light');
    this.radius.set(radius);
  }
}
