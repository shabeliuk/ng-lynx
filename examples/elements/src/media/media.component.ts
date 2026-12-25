import { ChangeDetectionStrategy, Component, computed, type ElementRef, signal, viewChild } from '@angular/core';
import { asLynxElement, lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxEvent, type LynxVideoFirstFrameEvent } from 'ng-lynx/elements';

type MediaError = LynxEvent<{ error_code?: number; error_msg?: string }>;

/**
 * `<video>`, and the same element playing sound: Lynx has no `<audio>`.
 *
 * It needs engine 4.1, and differs from a browser's in three ways (docs/guide/typed-templates.md):
 *  - It has no `autoplay`. The switch here calls `play()` from `(firstframe)`, which fires once
 *    per loaded source. `[autoplay]` is only for the web preview, which uses the browser's video.
 *  - It fires `paused`, where the browser fires `pause`. So both are bound.
 *  - iOS ignores a `src` equal to the current one, so Reload adds a counter to the address.
 */
@Component({
  selector: 'app-media',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card">
        <text class="demo-heading">Video</text>
        <video
          #videoRef
          class="video"
          [src]="videoUrl()"
          [autoplay]="autoplay()"
          object-fit="cover"
          (firstframe)="onFirstFrame($event)"
          (playing)="videoState.set('Playing')"
          (pause)="videoState.set('Paused')"
          (paused)="videoState.set('Paused')"
          (ended)="videoState.set('Finished')"
          (timeupdate)="onTimeUpdate($event)"
          (error)="videoState.set(problem($event))"
        ></video>
        <view class="progress">
          <view class="progress-done" [style.width.%]="percent()"></view>
        </view>
        <view class="demo-row">
          <view class="demo-button" (tap)="call(video(), 'play')"><text class="demo-button-label">Play</text></view>
          <view class="demo-button demo-quiet" (tap)="call(video(), 'pause')"><text class="demo-button-label">Pause</text></view>
        </view>
        <view class="demo-row">
          <view class="demo-button demo-quiet" (tap)="autoplay.set(!autoplay())"><text class="demo-button-label">Autoplay: {{ autoplay() ? 'on' : 'off' }}</text></view>
          <view class="demo-button demo-quiet" (tap)="reload()"><text class="demo-button-label">Reload</text></view>
        </view>
        <text class="demo-status">{{ videoState() }}, {{ clock() }}</text>
        <text class="demo-label">Earth from the International Space Station. NASA.</text>
      </view>

      <view class="demo-card last">
        <text class="demo-heading">Sound</text>
        <text class="demo-text">Lynx has no &lt;audio&gt;. A &lt;video&gt; without height plays an .mp3 just as well.</text>
        <video
          #audioRef
          class="audio"
          [src]="audioUrl"
          [autoplay]="audioOn()"
          (playing)="audioState.set('Playing')"
          (pause)="audioState.set('Paused')"
          (paused)="audioState.set('Paused')"
          (ended)="onAudioEnded()"
          (error)="audioState.set(problem($event))"
        ></video>
        <view class="demo-button demo-quiet" (tap)="toggleAudio()"><text class="demo-button-label">{{ audioOn() ? 'Pause' : 'Play' }} the track</text></view>
        <text class="demo-status">{{ audioState() }}</text>
        <text class="demo-label">Bach, Goldberg Variation 4, played by Kimiko Ishizaka. CC0.</text>
      </view>
    </scroll-view>
  `,
})
export class MediaScreen {
  protected readonly video = viewChild<ElementRef>('videoRef');
  protected readonly audio = viewChild<ElementRef>('audioRef');

  // From public/media. An engine has no page to resolve a relative address against.
  private readonly clip = lynxAssetUrl('media/earth-from-iss.mp4');
  protected readonly audioUrl = lynxAssetUrl('media/goldberg-variation-4.mp3');

  /** Raised by Reload, so the engine sees a new address and loads the clip again. */
  private readonly reloads = signal(0);
  protected readonly videoUrl = computed(() => (this.reloads() ? `${this.clip}?reload=${this.reloads()}` : this.clip));

  protected readonly autoplay = signal(false);
  protected readonly videoState = signal('Ready');
  protected readonly audioOn = signal(false);
  protected readonly audioState = signal('Ready');

  private readonly current = signal(0);
  private readonly duration = signal(0);
  protected readonly percent = computed(() => (this.duration() ? Math.min(100, (this.current() / this.duration()) * 100) : 0));
  protected readonly clock = computed(() => `${this.current().toFixed(0)} of ${this.duration().toFixed(0)} s`);

  protected onFirstFrame(event: LynxVideoFirstFrameEvent): void {
    const duration = event.detail?.duration;
    if (typeof duration === 'number' && duration > 0) this.duration.set(duration);
    if (this.autoplay()) this.call(this.video(), 'play');
  }

  /** Both numbers are in seconds. */
  protected onTimeUpdate(event: LynxEvent<{ current: number; duration: number }>): void {
    if (typeof event.detail?.current === 'number') this.current.set(event.detail.current);
    if (typeof event.detail?.duration === 'number') this.duration.set(event.detail.duration);
  }

  protected call(element: ElementRef | undefined, method: 'play' | 'pause'): void {
    if (element) asLynxElement(element.nativeElement).invoke({ method });
  }

  protected toggleAudio(): void {
    this.audioOn.update((on) => !on);
    this.call(this.audio(), this.audioOn() ? 'play' : 'pause');
  }

  protected onAudioEnded(): void {
    this.audioOn.set(false);
    this.audioState.set('Finished');
  }

  protected reload(): void {
    this.reloads.update((count) => count + 1);
    this.current.set(0);
    this.videoState.set('Ready');
  }

  protected problem(event: MediaError): string {
    return `Problem: ${event.detail?.error_msg ?? event.detail?.error_code ?? 'unknown'}`;
  }
}
