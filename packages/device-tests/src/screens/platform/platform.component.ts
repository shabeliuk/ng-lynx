import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { LynxObject, lynxAssetUrl, lynxForeground, onLynxLowMemory, lynxSelectRoot, lynxSelectUniqueID } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxTouchEvent } from 'ng-lynx/elements';
import { lynxEventSource } from 'ng-lynx/http';
import type { Subscription } from 'rxjs';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * The platform APIs that have no element of their own: a query on the page root, a query
 * by an event's uid, server-sent events, and lynx.reload. Each shows its result on screen.
 */
@Component({
  selector: 'app-platform',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  host: { class: 'fill' },
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Platform APIs</text>

      <view class="button" [flatten]="false" accessibility-label="Toggle grayscale" (tap)="toggleGrayscale()">
        <text class="button-label">{{ grayscale() ? 'Colour page' : 'Grayscale page' }}</text>
      </view>
      <!-- On Android the button's accessibility-label hides its inner text from Maestro. -->
      <text class="line" [flatten]="false">Grayscale: {{ grayscale() ? 'on' : 'off' }}</text>

      <view class="boxes" [flatten]="false" (tap)="paintTapped($event)">
        <view class="box" [flatten]="false" accessibility-label="Box 1"></view>
        <view class="box" [flatten]="false" accessibility-label="Box 2"></view>
        <view class="box" [flatten]="false" accessibility-label="Box 3"></view>
      </view>
      <text class="line" [flatten]="false">Painted uid: {{ paintedUid() }}</text>

      <view class="button" [flatten]="false" accessibility-label="Connect SSE" (tap)="connect()">
        <text class="button-label">Connect SSE</text>
      </view>
      <text class="line" [flatten]="false">SSE: {{ sse() }}</text>

      <view class="button" [flatten]="false" accessibility-label="Hook taps" (tap)="hookTaps()">
        <text class="button-label">Hook taps</text>
      </view>
      <view class="button" [flatten]="false" accessibility-label="Tap hooked" (tap)="tapHooked()">
        <text class="button-label">Tap hooked</text>
      </view>
      <text class="line" [flatten]="false">Before publish: {{ beforePublish() }}</text>

      <view class="button" [flatten]="false" accessibility-label="Add font" (tap)="addFont()">
        <text class="button-label">Add font</text>
      </view>
      <text class="line" [flatten]="false">Font: {{ font() }}</text>

      <view class="button" [flatten]="false" accessibility-label="Prefetch image" (tap)="prefetch()">
        <text class="button-label">Prefetch image</text>
      </view>
      <text class="line" [flatten]="false">Prefetch: {{ prefetched() }}</text>

      <view class="button" [flatten]="false" accessibility-label="Reload with data" (tap)="reload()">
        <text class="button-label">Reload with data</text>
      </view>
      <!-- What lynxForeground() has been since this screen opened: the lifecycle flow reads it. -->
      <text class="line" [flatten]="false">Foreground: {{ foregroundSeen().join(', ') }}</text>
      <text class="line" [flatten]="false">Low memory: {{ lowMemory() }}</text>
    </view>
    </scroll-view>
  `,
})
export class PlatformComponent {
  private readonly lynxObject = inject(LynxObject);
  protected readonly grayscale = signal(false);
  protected readonly paintedUid = signal('none');
  protected readonly sse = signal('not connected');
  protected readonly beforePublish = signal('not hooked');
  protected readonly font = signal('not added');
  protected readonly prefetched = signal('not asked');
  protected readonly foregroundSeen = signal<boolean[]>([]);
  private readonly foreground = lynxForeground();
  protected readonly lowMemory = signal('no warning');
  private calls = 0;
  private subscription?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
    onLynxLowMemory((level) => {
      this.lowMemory.set(level);
      console.log(`[device-tests] low memory: ${level}`);
    });
    effect(() => {
      const now = this.foreground();
      this.foregroundSeen.update((seen) => [...seen, now]);
    });
  }

  protected toggleGrayscale(): void {
    this.grayscale.update((on) => !on);
    lynxSelectRoot().setNativeProps({ filter: this.grayscale() ? 'grayscale(100%)' : 'none' });
  }

  /** One handler on the row; the tapped child arrives as event.target. */
  protected paintTapped(event: LynxTouchEvent): void {
    if (event.target.uid === event.currentTarget.uid) return;
    lynxSelectUniqueID(event.target.uid).setNativeProps({ 'background-color': '#e5484d' });
    this.paintedUid.set(String(event.target.uid));
  }

  protected connect(): void {
    this.subscription?.unsubscribe();
    let count = 0;
    this.sse.set('connecting');
    // The test server's /sse sends three events, named and unnamed, then holds the line open.
    this.subscription = lynxEventSource(lynxAssetUrl('sse'), { events: ['tick'] }).subscribe({
      next: (event) => this.sse.set(`${++count} events, last ${event.type}: ${event.data}`),
      error: () => this.sse.set(`error after ${count} events`),
    });
  }

  /** `lynx.beforePublishEvent`: what a hook on 'tap' is called with, and when. */
  protected hookTaps(): void {
    this.calls = 0;
    this.beforePublish.set('hooked, no taps yet');
    this.lynxObject.beforePublishEvent.add('tap', (...args: unknown[]) => {
      this.calls += 1;
      const first = args[0] as Record<string, unknown> | undefined;
      this.beforePublish.set(
        `${this.calls} calls, ${args.length} args, first is ${typeof first}${first && typeof first === 'object' ? ` with keys ${Object.keys(first).slice(0, 6).join(',')}` : ''}`,
      );
    });
  }

  protected tapHooked(): void {
    // Nothing to do: the tap itself is what the hook sees.
  }

  /** `lynx.addFont` with something that isn't a font: does the engine call back, and when? */
  protected addFont(): void {
    this.font.set('asked');
    this.lynxObject.addFont({ 'font-family': 'ng-lynx-test', src: `url(${lynxAssetUrl('square.png')})` }, () =>
      this.font.set('callback fired'),
    );
    setTimeout(() => this.font.update((state) => (state === 'asked' ? 'no callback in 4 s' : state)), 4000);
  }

  /** `lynx.requestResourcePrefetch` for an image the test server has. */
  protected prefetch(): void {
    this.prefetched.set('asked');
    void this.lynxObject
      .requestResourcePrefetch({ data: [{ uri: lynxAssetUrl('square.png'), type: 'image' }] }, { awaitComplete: true, awaitTimeout: 5000 })
      .then((result) => this.prefetched.set(`code ${result.code}, ${result.details.length} details: ${result.msg}`));
    setTimeout(() => this.prefetched.update((state) => (state === 'asked' ? 'no result in 6 s' : state)), 6000);
  }

  protected reload(): void {
    void this.lynxObject.reload({ mockData: 'Reloaded' });
  }
}
