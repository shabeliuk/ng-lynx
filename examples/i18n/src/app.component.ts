import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { DemoShell } from 'ng-lynx-example-kit';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * Every text is a `$localize` message with an id of its own (`@@title`). The build puts one
 * language into each bundle, from `locales/uk.json`, so nothing is looked up on the phone.
 *
 * The `i18n="@@title"` attribute in a template works too, and `ng-lynx-extract-i18n` collects
 * both kinds. See docs/guide/i18n.md.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, LYNX_ELEMENTS],
  template: `
    <demo-shell [title]="title" [lead]="subtitle">
      <view class="demo-card">
        <text class="demo-heading">{{ greeting() }}</text>
        <view class="demo-button" (tap)="sayHello()"><text class="demo-button-label">{{ sayHelloButton }}</text></view>
        <text class="demo-status">{{ response() }}</text>
      </view>
      <view class="demo-card">
        <text class="demo-heading">{{ language }}</text>
        <text class="demo-text">{{ about }}</text>
      </view>
    </demo-shell>
  `,
})
export class AppComponent {
  readonly name = signal('Ada');
  readonly response = signal('');

  readonly title = $localize`:@@title:Welcome`;
  readonly subtitle = $localize`:An instruction below the greeting@@subtitle:Tap the button below to say hello back.`;
  readonly sayHelloButton = $localize`:@@sayHelloButton:Say hello`;

  /** What this demo shows, translated like everything else. */
  readonly language = $localize`:The language this build was made in@@language:Language: English`;
  readonly about = $localize`:What the demo shows@@about:This screen was translated when the app was built, not on your phone. npm run dev builds it in English and npm run dev:ua in Ukrainian. Each bundle holds one language, so changing the phone's language changes nothing here. The greeting puts a name into a translated sentence.`;

  // `$localize` isn't itself reactive — re-evaluate it inside a `computed()`
  // so the greeting still tracks `name()`, the same way any other derived
  // signal would.
  readonly greeting = computed(() => $localize`:@@greeting:Hello, ${this.name()}:name:!`);

  sayHello(): void {
    this.response.set($localize`:@@helloBack:Hello to you too!`);
  }
}
