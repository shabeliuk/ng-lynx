import { ChangeDetectionStrategy, Component, type ElementRef, signal, viewChild } from '@angular/core';
import { asLynxElement, whenFlushed } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxEvent } from 'ng-lynx/elements';

/** How long the pretend server takes to answer a pull to refresh. */
const REFRESH_MS = 1200;

/**
 * The containers with native behavior of their own: `<overlay>`, `<refresh>`, `<viewpager>` and
 * `<scroll-coordinator>` (docs/guide/typed-templates.md).
 *
 * Two of them scroll inside this screen's own scroll-view. A native scroller loses the gesture to
 * the one around it, and catching the event in JavaScript doesn't change that. So the page stops
 * scrolling while a finger is inside: `[enable-scroll]`, set by the touch events.
 */
@Component({
  selector: 'app-containers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical" [enable-scroll]="pageScrolls()">
      <view class="demo-card">
        <text class="demo-heading">Dialog</text>
        <text class="demo-text">&lt;overlay&gt; opens above the whole page. Android's back button closes it.</text>
        <view class="demo-button" (tap)="showOverlay()"><text class="demo-button-label">Open the dialog</text></view>
        <!-- Removed when it's closed, not only hidden: a hidden overlay left its text on screen. -->
        @if (overlayMounted()) {
          <!-- The overlay is position: fixed, and its one child is a full-size backdrop holding the
               dialog. With the dialog as the direct child, Android never got its taps. -->
          <overlay
            class="overlay"
            [level]="2"
            [visible]="overlayShown()"
            (dismissoverlay)="onOverlayDismissed()"
            (requestclose)="hideOverlay()"
          >
            <view class="overlay-backdrop" (tap)="hideOverlay()">
              <view class="overlay-dialog" (catchtap)="keepOverlayOpen()">
                <text class="demo-heading">Above everything</text>
                <text class="demo-text">Tap outside, or the button.</text>
                <view class="demo-button demo-quiet" (tap)="hideOverlay()"><text class="demo-button-label">Close</text></view>
              </view>
            </view>
          </overlay>
        }
      </view>

      <view class="demo-card">
        <text class="demo-heading">Pull to refresh</text>
        <text class="demo-text">Pull the list down. &lt;refresh&gt; has the native gesture, your code loads the rows.</text>
        <view (touchstart)="pageScrolls.set(false)" (touchend)="pageScrolls.set(true)" (touchcancel)="pageScrolls.set(true)">
          <refresh #refresh class="refresh" (startrefresh)="load()">
            <refresh-header class="refresh-header" [class.refresh-loading]="loading()">
              <text class="demo-text">{{ loading() ? 'Loading…' : 'Pull down' }}</text>
            </refresh-header>
            <!-- A height, not flex: 1: <refresh> gives its content no size to fill. -->
            <scroll-view class="refresh-body" scroll-orientation="vertical">
              @for (row of messages(); track row) {
                <text class="message">{{ row }}</text>
              }
            </scroll-view>
          </refresh>
        </view>
      </view>

      <view class="demo-card">
        <text class="demo-heading">Pages</text>
        <text class="demo-text">&lt;viewpager&gt; swipes like the system's own. Buttons can turn its pages too.</text>
        <viewpager #pager class="pager" (change)="onPage($event)">
          @for (color of pages; track color; let i = $index) {
            <viewpager-item class="page" [style.background-color]="color">
              <view class="page-content"><text class="demo-heading">Page {{ i + 1 }}</text></view>
            </viewpager-item>
          }
        </viewpager>
        <view class="demo-row">
          <view class="demo-button demo-quiet" (tap)="turnTo(page() - 1)"><text class="demo-button-label">Previous</text></view>
          <view class="demo-button demo-quiet" (tap)="turnTo(page() + 1)"><text class="demo-button-label">Next</text></view>
        </view>
      </view>

      <view class="demo-card last">
        <text class="demo-heading">Collapsing header</text>
        <text class="demo-text">Scroll the rows: the header folds away, the toolbar stays. &lt;scroll-coordinator&gt; does it natively.</text>
        <!-- Android needs android-nested-scroll-as-child to take the drag from the page around it,
             and the slot's scroll-view needs enable-new-nested to hand its scroll to the header. -->
        <scroll-coordinator
          class="coordinator"
          [android-nested-scroll-as-child]="true"
          (touchstart)="pageScrolls.set(false)"
          (touchend)="pageScrolls.set(true)"
          (touchcancel)="pageScrolls.set(true)"
        >
          <scroll-coordinator-toolbar class="coordinator-toolbar">
            <text class="demo-text">Toolbar</text>
          </scroll-coordinator-toolbar>
          <scroll-coordinator-header class="coordinator-header">
            <text class="demo-value">Header</text>
          </scroll-coordinator-header>
          <scroll-coordinator-slot class="coordinator-slot">
            <scroll-view class="coordinator-rows" scroll-orientation="vertical" enable-new-nested="true">
              @for (row of rows; track row) {
                <text class="message">Row {{ row }}</text>
              }
            </scroll-view>
          </scroll-coordinator-slot>
        </scroll-coordinator>
      </view>
    </scroll-view>
  `,
})
export class ContainersScreen {
  /** Off while a finger is inside a scroller of its own (see above). */
  protected readonly pageScrolls = signal(true);

  // --- The dialog ---
  protected readonly overlayMounted = signal(false);
  /** Its `visible`: off when it's created, on once that has landed. */
  protected readonly overlayShown = signal(false);
  private overlayUnmountTimer: ReturnType<typeof setTimeout> | undefined;
  /** Set by hideOverlay until the dismiss it asked for arrives. */
  private overlayClosing = false;

  /**
   * Create the overlay hidden, then show it. Android applies `level` only
   * while the overlay is hidden: created with `visible` already on, the level
   * landed on a showing overlay and Explorer 4.1 raised "Overlay set Level
   * error!" (LynxError 2298) and kept the default level. The timeout lets the
   * render that creates it run first; whenFlushed waits for that batch to
   * reach the Main Thread.
   */
  showOverlay(): void {
    this.overlayClosing = false;
    clearTimeout(this.overlayUnmountTimer);
    this.overlayMounted.set(true);
    setTimeout(() => {
      void whenFlushed().then(() => {
        if (this.overlayMounted()) this.overlayShown.set(true);
      });
    });
  }

  /**
   * Hide it, then remove it once it has said so: unmounting in the same
   * render took the `(dismissoverlay)` listener with it, so the event fired
   * natively and was never counted. The timer covers a platform that
   * doesn't send the event; removal is what keeps nothing stranded on screen.
   */
  hideOverlay(): void {
    if (!this.overlayMounted()) return;
    this.overlayClosing = true;
    this.overlayShown.set(false);
    clearTimeout(this.overlayUnmountTimer);
    this.overlayUnmountTimer = setTimeout(() => this.overlayMounted.set(false), 1000);
  }

  /**
   * Only a dismiss that follows hideOverlay counts: iOS (Explorer 4.1) also
   * reports one for the hidden state the overlay is created in, and acting
   * on that unmounted it before it was ever shown.
   */
  onOverlayDismissed(): void {
    if (!this.overlayClosing) return;
    this.overlayClosing = false;
    clearTimeout(this.overlayUnmountTimer);
    this.overlayMounted.set(false);
  }

  /** The card's catchtap: a tap on the card mustn't reach the backdrop. */
  keepOverlayOpen(): void {}

  // --- Pull to refresh ---
  private readonly refresh = viewChild<ElementRef>('refresh');
  protected readonly loading = signal(false);
  protected readonly messages = signal(Array.from({ length: 12 }, (_, i) => `Message ${12 - i}`));

  protected load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    setTimeout(() => {
      this.loading.set(false);
      this.messages.update((messages) => [`Message ${messages.length + 1}, just in`, ...messages]);
      // The header stays open until the element is told that the loading is over.
      const refresh = this.refresh();
      if (refresh) asLynxElement(refresh.nativeElement).invoke({ method: 'finishRefresh' });
    }, REFRESH_MS);
  }

  // --- Pages ---
  private readonly pager = viewChild<ElementRef>('pager');
  protected readonly pages = ['#3d5a80', '#5d576b', '#4f8a6b'];
  protected readonly page = signal(0);

  protected onPage(event: LynxEvent<{ index: number }>): void {
    this.page.set(event.detail?.index ?? 0);
  }

  protected turnTo(index: number): void {
    const pager = this.pager();
    if (!pager) return;
    asLynxElement(pager.nativeElement).invoke({
      method: 'selectTab',
      params: { index: Math.max(0, Math.min(this.pages.length - 1, index)), smooth: true },
      // iOS fails a selectTab that a newer one or a touch interrupts. The newer one wins, so
      // that's no problem, and without a `fail` a dev build reports it as an error.
      fail: (error) => {
        if (!JSON.stringify(error).includes('break by')) console.warn('selectTab failed', error);
      },
    });
  }

  // --- The collapsing header ---
  protected readonly rows = Array.from({ length: 20 }, (_, i) => i + 1);
}
