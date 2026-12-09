import { ChangeDetectionStrategy, Component, type ElementRef, signal, ViewChild } from '@angular/core';
import { asLynxElement, lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/** `<video>`: `play` and `pause` through `invoke`, and the events they raise. */
@Component({
  selector: 'app-video',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">Video {{ state() }}</text>
      <video
        #clip
        class="clip"
        [src]="src"
        object-fit="cover"
        [muted]="true"
        [loop]="true"
        (playing)="state.set('playing')"
        (paused)="state.set('paused')"
        (error)="state.set('failed')"
      ></video>
      <view class="button" [flatten]="false" accessibility-label="Play video" (tap)="call('play')">
        <text class="button-label">Play video</text>
      </view>
      <view class="button" [flatten]="false" accessibility-label="Pause video" (tap)="call('pause')">
        <text class="button-label">Pause video</text>
      </view>
    </view>
  `,
})
export class VideoComponent {
  @ViewChild('clip') private clip?: ElementRef;
  protected readonly src = lynxAssetUrl('media/clip.mp4');
  protected readonly state = signal('stopped');

  protected call(method: 'play' | 'pause'): void {
    if (!this.clip) return;
    asLynxElement(this.clip.nativeElement).invoke({ method, fail: () => this.state.set(`refused ${method}`) });
  }
}
