import { ChangeDetectionStrategy, Component, type ElementRef, signal, ViewChild } from '@angular/core';
import { asLynxElement } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxEvent } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/** `<viewpager>`, swiped and driven by `selectTab`, and `<refresh>`, pulled and driven by code. */
@Component({
  selector: 'app-pager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">On page {{ index() + 1 }}, refreshed {{ refreshes() }}</text>
      <viewpager #pager class="pager" (change)="onChange($event)">
        @for (name of pages; track name) {
          <viewpager-item class="pager-item">
            <text class="line" [flatten]="false">{{ name }}</text>
          </viewpager-item>
        }
      </viewpager>
      <view class="button" [flatten]="false" accessibility-label="Last page" (tap)="selectLast()">
        <text class="button-label">Last page</text>
      </view>
      <refresh #refresh class="refresh" (startrefresh)="onRefresh()">
        <refresh-header class="refresh-header">
          <text class="line">Loading</text>
        </refresh-header>
        <scroll-view class="refresh-body" scroll-orientation="vertical">
          <text class="line" [flatten]="false">Pull from here</text>
        </scroll-view>
      </refresh>
      <view class="button" [flatten]="false" accessibility-label="Refresh by code" (tap)="autoRefresh()">
        <text class="button-label">Refresh by code</text>
      </view>
    </view>
  `,
})
export class PagerComponent {
  @ViewChild('pager') private pager?: ElementRef;
  @ViewChild('refresh') private refresh?: ElementRef;
  protected readonly pages = ['First page', 'Second page', 'Third page'];
  protected readonly index = signal(0);
  protected readonly refreshes = signal(0);

  protected onChange(event: LynxEvent<unknown>): void {
    this.index.set((event.detail as { index: number }).index);
  }

  protected selectLast(): void {
    if (!this.pager) return;
    asLynxElement(this.pager.nativeElement).invoke({
      method: 'selectTab',
      params: { index: this.pages.length - 1, smooth: false },
    });
  }

  protected onRefresh(): void {
    this.refreshes.update((n) => n + 1);
    setTimeout(() => this.call('finishRefresh'), 500);
  }

  protected autoRefresh(): void {
    this.call('autoStartRefresh');
  }

  private call(method: string): void {
    if (this.refresh) asLynxElement(this.refresh.nativeElement).invoke({ method });
  }
}
