import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { lynxAssetUrl } from 'ng-lynx';
import { DemoShell } from 'ng-lynx-example-kit';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { LynxSlider, LynxStepper } from 'ng-lynx/forms';

/**
 * What a screen reader needs to know, in the template (docs/guide/accessibility.md):
 *
 *  - The image says what's in the picture. Its name is in the text beside it, so repeating it
 *    would only be read twice.
 *  - The divider is decoration, so it's hidden from the screen reader.
 *  - The bar says that it's a progress bar, and its value.
 *  - The button's label says what a tap will do now, and changes with it.
 *  - The message has actions of its own beyond a tap.
 *  - The slider and the stepper from `ng-lynx/forms` bring their labels and values with them.
 *
 * In the web preview these do nothing: Lynx's web runtime doesn't turn them into ARIA.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, LYNX_ELEMENTS, FormsModule, LynxSlider, LynxStepper],
  template: `
    <demo-shell title="Accessibility" lead="Turn on VoiceOver or TalkBack. Every part of this profile says what it is.">
      <scroll-view class="demo-body" scroll-orientation="vertical">
        <view class="demo-card">
          <view class="person">
            <image
              class="avatar"
              [src]="avatarSrc"
              mode="aspectFill"
              accessibility-label="Profile photo: a tabby kitten looking at the camera"
            />
            <!-- Decoration: nothing to read out. -->
            <view class="divider" [accessibility-elements-hidden]="true"></view>
            <view class="identity">
              <text class="demo-heading">Ada Lovelace</text>
              <text class="demo-text">&#64;ada</text>
            </view>
          </view>

          <text class="demo-label">Profile completeness</text>
          <view
            class="progress-track"
            accessibility-role-description="progressbar"
            [accessibility-value]="completeness() + '%'"
          >
            <view class="progress-fill" [style.width.%]="completeness()"></view>
          </view>

          <view
            class="demo-button"
            [class.demo-quiet]="following()"
            accessibility-traits="button"
            [accessibility-label]="following() ? 'Unfollow Ada Lovelace' : 'Follow Ada Lovelace'"
            (tap)="toggleFollow()"
          >
            <text class="demo-button-label">{{ following() ? 'Following' : 'Follow' }}</text>
          </view>
        </view>

        <view
          class="demo-card"
          [accessibility-actions]="['Reply', 'Archive']"
          accessibility-label="Message from Ada: Analytical Engine draft attached"
        >
          <text class="demo-heading">Ada: Analytical Engine draft attached</text>
          <text class="demo-text">Two actions of its own, Reply and Archive, that a screen reader offers.</text>
        </view>

        <view class="demo-card last">
          <text class="demo-heading">Controls</text>
          <text class="demo-label">Notification volume: {{ volume }}</text>
          <lynx-slider [min]="0" [max]="100" [step]="10" [(ngModel)]="volume" />

          <text class="demo-label">Team size</text>
          <lynx-stepper [min]="1" [max]="12" [(ngModel)]="teamSize" />
        </view>
      </scroll-view>
    </demo-shell>
  `,
})
export class AppComponent {
  /** From public/. An engine has no page to resolve a relative address against. */
  readonly avatarSrc = lynxAssetUrl('media/avatar.jpg');
  readonly following = signal(false);
  readonly completeness = signal(80);
  volume = 50;
  teamSize = 3;

  toggleFollow(): void {
    this.following.update((v) => !v);
  }
}
