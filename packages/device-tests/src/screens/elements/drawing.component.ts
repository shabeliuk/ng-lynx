import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * `<svg>` from inline markup and from a file, `<webview>` with inline HTML (no network),
 * and `<blur-view>` over a gradient. The flow compares a picture of the screen.
 */
@Component({
  selector: 'app-drawing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">Drawn {{ drawn() }}, from a file {{ fromFile() }}</text>
      <text class="line" [flatten]="false">Web page {{ web() }}</text>
      <view class="drawing-row">
        <svg class="drawing-svg" [content]="markup" (load)="drawn.set('yes')"></svg>
        <svg class="drawing-svg" [src]="file" (load)="fromFile.set('yes')"></svg>
      </view>
      <webview class="drawing-web" [html]="html" (load)="web.set('loaded')" (error)="web.set('failed')"></webview>
      <view class="drawing-backdrop" [flatten]="false">
        <text class="drawing-sharp">SHARP EDGES UNDER THE BLUR</text>
        <blur-view class="drawing-blur" blur-radius="8px" blur-effect="light"></blur-view>
      </view>
    </view>
  `,
})
export class DrawingComponent {
  protected readonly markup =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#dd0031"/></svg>';
  protected readonly file = lynxAssetUrl('drawing.svg');
  protected readonly html =
    '<html><head><meta name="viewport" content="width=device-width"></head>' +
    '<body style="margin:0;background:#2a9d8f;color:#fff;font:16px sans-serif;padding:12px">Inside a web page</body></html>';

  protected readonly drawn = signal('no');
  protected readonly fromFile = signal('no');
  protected readonly web = signal('waiting');
}
