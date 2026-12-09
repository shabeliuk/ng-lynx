import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * Messages translated when the app is built: `$localize` in code, with a placeholder, and the
 * `i18n` attribute in the template. The build gives the Ukrainian ones (`uk.json`).
 */
@Component({
  selector: 'app-i18n',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'app' },
  template: `
    <view class="page">
      <text class="title" [flatten]="false">{{ title }}</text>
      <text class="line" [flatten]="false" i18n="@@attr">Attribute message</text>
      <text class="line" [flatten]="false">{{ greeting() }}</text>
      <view class="button" [flatten]="false" [accessibility-label]="buttonLabel" (tap)="name.set('Grace')">
        <text class="button-label">{{ buttonLabel }}</text>
      </view>
    </view>
  `,
})
export class I18nComponent {
  protected readonly name = signal('Ada');
  protected readonly title = $localize`:@@title:Welcome`;
  protected readonly buttonLabel = $localize`:@@button:Change the name`;
  protected readonly greeting = computed(() => $localize`:@@greeting:Hello, ${this.name()}:name:!`);
}
