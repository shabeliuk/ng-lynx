import { ChangeDetectionStrategy, Component, type ElementRef, signal, viewChild } from '@angular/core';
import { asLynxElement, type LynxInvokeOptions, lynxAssetUrl } from 'ng-lynx';
import {
  LYNX_ELEMENTS,
  LynxAnimaxView,
  type LynxAnimaxErrorEvent,
  type LynxAnimaxEvent,
  type LynxAnimaxReadyEvent,
} from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * The official AnimaX sample, from the @lynx-example/animax package. Its CDN host
 * didn't resolve from the test network, so the src case loads a file served
 * next to the bundle instead and this one is kept for reference.
 */
export const OFFICIAL_SRC = 'https://tosv-sg.tiktok-row.org/obj/lynx-artifacts-oss-sg/animax/showcase_url/logo.json';

const ease = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
const fall = { i: { x: 0.9, y: 1 }, o: { x: 0.5, y: 0 } };
const rise = { i: { x: 0.5, y: 1 }, o: { x: 0.1, y: 0 } };
const still = (k: unknown) => ({ a: 0, k });
const transform = (p: unknown, s: unknown = still([100, 100, 100]), o: unknown = still(100), a: unknown = still([0, 0, 0])) => ({
  o,
  r: still(0),
  p,
  a,
  s,
});
const shape = (it: unknown[]) => [
  {
    ty: 'gr',
    nm: 'group',
    it: [...it, { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) }],
  },
];

/**
 * A Lottie animation written by hand (Bodymovin 5.7 JSON): a ball that falls,
 * squashes on the floor and rises, over a shadow that widens as it lands.
 * 60 frames at 30 fps.
 */
const BOUNCE = JSON.stringify({
  v: '5.7.4',
  fr: 30,
  ip: 0,
  op: 60,
  w: 200,
  h: 200,
  nm: 'bounce',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'ball',
      sr: 1,
      ao: 0,
      ip: 0,
      op: 60,
      st: 0,
      bm: 0,
      ks: transform(
        {
          a: 1,
          k: [
            { t: 0, s: [100, 90, 0], ...fall },
            { t: 26, s: [100, 168, 0], ...rise },
            { t: 34, s: [100, 168, 0], ...rise },
            { t: 60, s: [100, 90, 0] },
          ],
        },
        {
          a: 1,
          k: [
            { t: 0, s: [100, 100, 100], ...ease },
            { t: 24, s: [90, 115, 100], ...ease },
            { t: 30, s: [135, 65, 100], ...ease },
            { t: 36, s: [90, 115, 100], ...ease },
            { t: 60, s: [100, 100, 100] },
          ],
        },
        still(100),
        // The ball's bottom edge, so the squash sits on the floor.
        still([0, 20, 0]),
      ),
      shapes: shape([
        { ty: 'el', nm: 'circle', p: still([0, 0]), s: still([40, 40]) },
        { ty: 'fl', nm: 'fill', c: still([0.97, 0.15, 0.52, 1]), o: still(100), r: 1 },
      ]),
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'shadow',
      sr: 1,
      ao: 0,
      ip: 0,
      op: 60,
      st: 0,
      bm: 0,
      ks: transform(
        still([100, 170, 0]),
        {
          a: 1,
          k: [
            { t: 0, s: [40, 40, 100], ...ease },
            { t: 30, s: [120, 100, 100], ...ease },
            { t: 60, s: [40, 40, 100] },
          ],
        },
        {
          a: 1,
          k: [
            { t: 0, s: [25], ...ease },
            { t: 30, s: [60], ...ease },
            { t: 60, s: [25] },
          ],
        },
      ),
      shapes: shape([
        { ty: 'el', nm: 'oval', p: still([0, 0]), s: still([60, 12]) },
        { ty: 'fl', nm: 'fill', c: still([0, 0, 0, 1]), o: still(100), r: 1 },
      ]),
    },
  ],
});

/**
 * `<animax-view>`, Lynx's native Lottie player (AnimaX), built into Lynx Explorer
 * on iOS and Android. The tag goes in the plugin's nativeElements, and the
 * LynxAnimaxView directive types its attributes and events. Its methods go through
 * asLynxElement<'animax-view'>(el).invoke(), typed too.
 */
@Component({
  selector: 'l-animax',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, LynxAnimaxView, DemoPage, DemoCase],
  template: `
    <demo-page title="AnimaX (Lottie)" family="Lynx">
      <demo-case title="Inline JSON, autoplay, loop" note="A hand-written Lottie (squash-and-stretch bounce over a shadow) passed through the json attribute. Needs nativeElements: ['animax-view'] in the plugin options: without it ng-lynx turns the unknown tag into a plain view, nothing draws, and a dev build warns with the option to set." status="ok">
        <view class="ax-surface">
          <animax-view class="ax-view" [json]="bounce" [autoplay]="true" [loop]="true" (ready)="log('inline', $event)" (error)="log('inline', $event)"></animax-view>
        </view>
        <text class="mono">{{ inlineLog() }}</text>
      </demo-case>

      <demo-case title="src URL, half speed, auto-reverse" note="A Lottie file (a spinning, colour-shifting square) loaded by URL from next to the bundle, with speed 0.5 and auto-reverse. (The official sample's CDN didn't resolve from the test network.)" status="ok">
        <view class="ax-surface">
          <animax-view class="ax-view" [src]="remote" [autoplay]="true" [loop]="true" [speed]="0.5" [auto-reverse]="true" (ready)="log('remote', $event)" (error)="log('remote', $event)"></animax-view>
        </view>
        <text class="mono">{{ remoteLog() }}</text>
      </demo-case>

      <demo-case title="Player controls and events" note="play, pause, resume, stop and seek through invoke(); ready, start, repeat, completion and update events. Plays twice (loop-count 2, without loop, which would override it). Frame 30 pauses, then seeks. Android: all as expected. iOS: no repeat event (start, then completion), and a seek after completion reports success but doesn't redraw." status="partial">
        <view class="ax-surface">
          <animax-view
            #player
            class="ax-view"
            [json]="bounce"
            [autoplay]="false"
            [loop-count]="2"
            (ready)="onReady($event)"
            (start)="event('start')"
            (repeat)="event('repeat')"
            (completion)="event('completion')"
            (cancel)="event('cancel')"
            (update)="onUpdate($event)"
          ></animax-view>
        </view>
        <view class="row">
          <view class="btn" (tap)="call({ method: 'play' })"><text class="btn-label">Play</text></view>
          <view class="btn" (tap)="call({ method: 'pause' })"><text class="btn-label">Pause</text></view>
          <view class="btn" (tap)="call({ method: 'resume' })"><text class="btn-label">Resume</text></view>
          <view class="btn" (tap)="call({ method: 'stop' })"><text class="btn-label">Stop</text></view>
          <view class="btn" (tap)="seekTo(30)"><text class="btn-label">Frame 30</text></view>
        </view>
        <text class="mono">frame {{ frame() }} / {{ total() }} · {{ events() }}</text>
      </demo-case>

      <demo-case title="Query methods and playSegment" note="Through the typed invoke(): playSegment plays frames 15 to 45; getDuration gives { data: ms } (1999 for 60 frames at 30 fps), getCurrentFrame the frame as a bare number (45 after the segment), isAnimating { data: true } while it plays. The same on iOS and Android." status="ok">
        <view class="ax-surface ax-surface-small">
          <animax-view #query class="ax-view" [json]="bounce" [autoplay]="false" [keeplastframe]="true"></animax-view>
        </view>
        <view class="row">
          <view class="btn" (tap)="segment()"><text class="btn-label">15→45</text></view>
          <view class="btn" (tap)="ask('getDuration')"><text class="btn-label">Duration</text></view>
          <view class="btn" (tap)="ask('getCurrentFrame')"><text class="btn-label">Frame</text></view>
          <view class="btn" (tap)="ask('isAnimating')"><text class="btn-label">Playing?</text></view>
        </view>
        <text class="mono">{{ queryLog() }}</text>
      </demo-case>

      <demo-case title="When a file fails to load" note="Described rather than run, so the demo raises no real error. When a src can't be loaded (a wrong URL, no network), the view stays empty and fires (error) with the code in detail.code and the text in detail.msg (not detail.data, as Lynx's example types it). Measured on iOS and Android with a URL that doesn't exist: code 1. Lynx Explorer's developer tools also show it in a red box, as code 700 with the NSError text on iOS. The two players above log (error) this way." status="ok">
        <text class="mono">(error) → error 1: Error Domain=… (the loader's message)</text>
      </demo-case>
    </demo-page>
  `,
})
export class LynxAnimaxDemo {
  protected readonly bounce = BOUNCE;
  /** public/animax/spin.json, a hand-written Lottie served next to the bundle. */
  protected readonly remote = lynxAssetUrl('animax/spin.json');
  protected readonly inlineLog = signal('waiting for ready');
  protected readonly remoteLog = signal('waiting for ready');
  protected readonly frame = signal(0);
  protected readonly total = signal(0);
  protected readonly events = signal('no events yet');
  protected readonly queryLog = signal('not asked yet');
  private readonly player = viewChild.required<ElementRef>('player');
  private readonly query = viewChild.required<ElementRef>('query');

  protected log(which: 'inline' | 'remote', event: LynxAnimaxReadyEvent | LynxAnimaxErrorEvent): void {
    const d = event.detail;
    const text = 'code' in d ? `error ${d.code}: ${d.msg.slice(0, 60)}` : `ready, ${Math.round(d.total)} frames`;
    // The loaded-by-URL player says so: it's the one that can fail for the network's sake.
    if (which === 'inline') this.inlineLog.set(text);
    else this.remoteLog.set(`src: ${text}`);
  }

  protected onReady(event: LynxAnimaxReadyEvent): void {
    const total = Math.ceil(event.detail.total);
    this.total.set(total);
    this.event('ready');
    this.call({ method: 'subscribeUpdateEvents', params: { frames: Array.from({ length: total + 1 }, (_, i) => i) } });
  }

  protected onUpdate(event: LynxAnimaxEvent): void {
    this.frame.set(Math.round(event.detail.current));
  }

  protected event(name: string): void {
    this.events.update((all) => (all === 'no events yet' ? name : `${all} ${name}`).split(' ').slice(-5).join(' '));
  }

  protected seekTo(frame: number): void {
    this.call({ method: 'pause' });
    this.call({ method: 'seek', params: { frame }, success: () => this.frame.set(frame) });
  }

  protected call(options: LynxInvokeOptions<'animax-view'>): void {
    asLynxElement<'animax-view'>(this.player().nativeElement).invoke({
      fail: (err: unknown) => this.event(`${options.method}-failed:${JSON.stringify(err).slice(0, 40)}`),
      ...options,
    });
  }

  protected segment(): void {
    asLynxElement<'animax-view'>(this.query().nativeElement).invoke({
      method: 'playSegment',
      params: { startFrame: 15, endFrame: 45 },
      success: () => this.queryLog.set('playSegment ok'),
      fail: (err) => this.queryLog.set(`playSegment failed: ${JSON.stringify(err)}`),
    });
  }

  protected ask(method: 'getDuration' | 'getCurrentFrame' | 'isAnimating'): void {
    const player = asLynxElement<'animax-view'>(this.query().nativeElement);
    const fail = (err: unknown) => this.queryLog.set(`${method} failed: ${JSON.stringify(err)}`);
    if (method === 'getDuration') {
      player.invoke({ method, fail, success: (res) => this.queryLog.set(`duration ${res.data} ms`) });
    } else if (method === 'getCurrentFrame') {
      player.invoke({ method, fail, success: (frame) => this.queryLog.set(`frame ${frame}`) });
    } else {
      player.invoke({ method, fail, success: (res) => this.queryLog.set(res.data ? 'playing' : 'not playing') });
    }
  }
}
