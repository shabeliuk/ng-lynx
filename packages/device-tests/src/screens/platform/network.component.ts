import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationError, NavigationStart, Router } from '@angular/router';
import { lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * How the last lazy navigation from this screen went. Kept outside the component: the
 * navigation ends after this screen is gone, and the flow reads it on coming back. A
 * moment like "loading" passes before a slow CI runner may read the screen, so the flow
 * checks this instead: loaded, after at least the slow network's 3 s.
 */
let lastLazyLoad = 'none';

/**
 * A lazy route on a bad network. run.mjs's server slows the lazy chunk down, or cuts
 * its connection, when this screen asks (`/__network/<mode>`). Navigation shows what
 * the router did, and how long it took.
 *
 * It also sends HttpClient requests to the server's `/__headers/` echo, which answers
 * with the Content-Type each one arrived with. Lynx's own fetch adds
 * `text/plain;charset=UTF-8` to every request that has none, a GET included, and
 * strict servers refuse that; `provideLynxHttpClient()` stops it.
 */
@Component({
  selector: 'app-network',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  // The page scrolls: on CI's 320x640 emulator the last header line is below the fold.
  host: { class: 'fill' },
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Network</text>
      <text class="line" [flatten]="false">Network: {{ network() }}</text>
      @for (mode of modes; track mode.value) {
        <view class="button" [flatten]="false" [accessibility-label]="mode.label" (tap)="setNetwork(mode.value)">
          <text class="button-label">{{ mode.label }}</text>
        </view>
      }
      <view class="button" [flatten]="false" accessibility-label="Open lazy page" (tap)="openLazy()">
        <text class="button-label">Open lazy page</text>
      </view>
      <text class="line" [flatten]="false">Navigation: {{ navigation() }}</text>
      <text class="line" [flatten]="false">Last lazy load: {{ lastLazyLoad }}</text>
      @for (check of headerChecks; track check.name) {
        <text class="line" [flatten]="false">{{ check.name }} sends: {{ check.sent() }}</text>
      }
      <view class="scroll-room"></view>
    </view>
    </scroll-view>
  `,
})
export class NetworkComponent {
  private readonly router = inject(Router);
  protected readonly network = signal('normal');
  protected readonly navigation = signal('none');
  protected readonly modes = [
    { value: 'dropped', label: 'Drop network' },
    { value: 'slow', label: 'Slow network' },
    { value: 'normal', label: 'Restore network' },
  ];
  protected readonly lastLazyLoad = lastLazyLoad;
  private started = 0;
  private readonly http = inject(HttpClient);
  /** `expect` is what run.mjs checks the server saw; the screen shows what it did see. */
  protected readonly headerChecks = [
    { name: 'GET', method: 'GET', expect: 'none' },
    { name: 'DELETE', method: 'DELETE', expect: 'none' },
    { name: 'POST', method: 'POST', expect: 'application/json', body: { a: 1 } },
    // Lynx looks for its own spelling only, so it used to add a second Content-Type.
    {
      name: 'POST lower-case',
      method: 'POST',
      expect: 'application/json',
      body: { a: 1 },
      headers: { 'content-type': 'application/json' },
    },
  ].map((check) => ({ ...check, sent: signal('…') }));

  constructor() {
    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.started = Date.now();
        this.navigation.set('loading');
      } else if (event instanceof NavigationError) {
        const message = event.error instanceof Error ? event.error.message : String(event.error);
        this.navigation.set(`failed after ${Date.now() - this.started} ms: ${message}`);
      }
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    for (const check of this.headerChecks) {
      const url = lynxAssetUrl(`__headers/${check.name.replace(/\W+/g, '-').toLowerCase()}?expect=${check.expect}`);
      this.http
        .request<{ contentType: string }>(check.method, url, { body: check.body, headers: check.headers })
        .subscribe({
          next: (response) => check.sent.set(response.contentType),
          error: (err: { status?: number; message?: string }) => check.sent.set(`failed (${err.status}): ${err.message}`),
        });
    }
  }

  protected setNetwork(mode: string): void {
    fetch(lynxAssetUrl(`__network/${mode}`)).then(
      (response) => this.network.set(response.ok ? mode : `not set (${response.status})`),
      () => this.network.set('not set: run this screen under run.mjs'),
    );
  }

  protected openLazy(): void {
    const started = Date.now();
    // A failed navigation rejects too; NavigationError above already shows it.
    this.router.navigateByUrl('/lazy').then(
      (done) => {
        if (done) lastLazyLoad = `loaded after ${Date.now() - started} ms`;
      },
      () => undefined,
    );
  }
}
