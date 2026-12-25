import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

const PAGES = [
  { label: 'Lynx', url: 'https://lynxjs.org' },
  { label: 'Angular', url: 'https://angular.dev' },
] as const;

/** `<webview>`: a page from the web inside the app, for terms, help or a payment step. */
@Component({
  selector: 'app-web',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="demo-body">
      <text class="demo-text">&lt;webview&gt; shows a page from the web, for terms, help or a payment step.</text>
      <view class="demo-row">
        @for (page of pages; track page.url) {
          <view class="demo-button demo-quiet" (tap)="open(page.url)"><text class="demo-button-label">{{ page.label }}</text></view>
        }
      </view>
      <text class="demo-status">{{ status() }}</text>
      <webview class="webview" [src]="url()" (load)="status.set('Loaded ' + url())" (error)="status.set('Could not load ' + url())"></webview>
    </view>
  `,
})
export class WebScreen {
  protected readonly pages = PAGES;
  protected readonly url = signal<string>(PAGES[0].url);
  protected readonly status = signal(`Loading ${PAGES[0].url}`);

  protected open(url: string): void {
    if (url === this.url()) return;
    this.status.set(`Loading ${url}`);
    this.url.set(url);
  }
}
