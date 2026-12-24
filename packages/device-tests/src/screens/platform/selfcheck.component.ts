import {
  ChangeDetectionStrategy,
  Component,
  createEnvironmentInjector,
  type ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  runInInjectionContext,
  signal,
  viewChild,
} from '@angular/core';
import {
  asLynxElement,
  bundlePublicPath,
  DEFAULT_SHARED_MODULES,
  disableLynxOpLogging,
  enableLynxOpLogging,
  fetchBundle,
  hasFetchBundle,
  hasSharedModule,
  injectNativeBridge,
  injectNativeModule,
  injectSystemInfo,
  isBackgroundThread,
  isMainThread,
  loadBundleScript,
  LYNX_NATIVE_MODULES,
  LYNX_SYSTEM_INFO,
  LynxErrorHandler,
  LynxExposure,
  LynxGlobalEvents,
  LynxIntersectionObserver,
  type LynxNodesQuery,
  LynxPerformance,
  LynxSessionStorage,
  lynxAssetUrl,
  lynxCancelAnimationFrame,
  lynxForeground,
  lynxRequestAnimationFrame,
  lynxSelectAll,
  lynxSelectRoot,
  lynxSelectUniqueID,
  provideLynxNativeModules,
  publishSharedModule,
  readSharedModule,
  runOnMainThread,
  ShadowElement,
  sharedModuleExpression,
  sharedModuleKey,
  whenFlushed,
} from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { installStreamlessFetchShim } from 'ng-lynx/http';

import { BackButtonComponent } from '../../shared/back-button.component.js';
import { probeMainThreadApi } from '../../worklets.js';

/** Set by the deferred block's content, which has no other way to tell the screen it rendered. */
const deferred = signal(false);

@Component({
  selector: 'app-deferred-probe',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `<text class="line" [flatten]="false">Deferred block rendered</text>`,
})
export class DeferredProbeComponent {
  constructor() {
    deferred.set(true);
  }
}

interface Check {
  name: string;
  run: () => Promise<unknown> | unknown;
}

const REMOTE_CARD = lynxAssetUrl('remote/remote-fetch.lynx.bundle');
const CHECK_TIMEOUT = 8000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function expect(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(what);
}

/** Waits for `condition`, polling, and fails with `what` after `ms`. */
async function until(condition: () => boolean, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await sleep(50);
  }
}

/**
 * What a platform API does on a real engine, checked without a touch: the screen runs
 * each check as it opens and shows `Checks: passed/total`, then one line per failure.
 * The flow waits for `Self-check finished` and asserts there are no failures, so a new
 * API is added as one more entry in `checks()`.
 */
@Component({
  selector: 'app-selfcheck',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS, DeferredProbeComponent],
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Self-check</text>
      <view class="selfcheck-probes" [flatten]="false">
        <view #probe class="selfcheck-probe" [flatten]="false" exposure-id="probe" (uiappear)="appeared.set($event.target.uid)"></view>
        <view #resized class="selfcheck-probe selfcheck-resized" [flatten]="false"></view>
        <view class="selfcheck-probe" [flatten]="false"></view>
      </view>
      @defer (on viewport) {
        <app-deferred-probe />
      } @placeholder {
        <view class="selfcheck-probe" [flatten]="false"></view>
      }
      <text class="line" [flatten]="false">Checks: {{ passed() }}/{{ total }}</text>
      <text class="line" [flatten]="false">{{ finished() ? 'Self-check finished' : 'Self-check running: ' + current() }}</text>
      <text class="line" [flatten]="false">Failures: {{ failures().length === 0 ? 'none' : failures().length }}</text>
      @for (failure of failures(); track failure) {
        <text class="line" [flatten]="false">{{ failure }}</text>
      }
      <text class="line" [flatten]="false">Ticks: {{ ticks() }}</text>
    </view>
    </scroll-view>
  `,
})
export class SelfcheckComponent {
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  private readonly probe = viewChild.required<ElementRef>('probe');
  private readonly resized = viewChild.required<ElementRef>('resized');
  private readonly sessionStorage = inject(LynxSessionStorage);
  private readonly globalEvents = inject(LynxGlobalEvents);
  private readonly visibility = inject(LynxIntersectionObserver);
  private readonly exposure = inject(LynxExposure);
  private readonly performance = inject(LynxPerformance);
  private readonly foreground = lynxForeground();

  /** The probe's unique id, from its `(uiappear)`. */
  protected readonly appeared = signal<number | undefined>(undefined);
  protected readonly ticks = signal(0);
  protected readonly passed = signal(0);
  protected readonly failures = signal<string[]>([]);
  protected readonly current = signal('');
  protected readonly finished = signal(false);
  private readonly list = this.checks();
  protected readonly total = this.list.length;

  constructor() {
    // After the first render, so the probes exist and are on screen.
    setTimeout(() => void this.runAll(), 300);
  }

  private async runAll(): Promise<void> {
    for (const { name, run } of this.list) {
      this.current.set(name);
      try {
        await Promise.race([
          Promise.resolve().then(run),
          sleep(CHECK_TIMEOUT).then(() => {
            throw new Error('no answer');
          }),
        ]);
        this.passed.update((n) => n + 1);
        console.log(`[device-tests] selfcheck ok: ${name}`);
      } catch (error) {
        const message = `${name}: ${(error as Error).message}`;
        this.failures.update((all) => [...all, message]);
        console.log(`[device-tests] selfcheck FAILED ${message}`);
      }
    }
    this.finished.set(true);
  }

  private checks(): Check[] {
    const element = (): ShadowElement => asLynxElement(this.probe().nativeElement);
    const inContext = <T>(fn: () => T, injector: Injector = this.injector): T => runInInjectionContext(injector, fn);
    return [
      {
        // fields({ size }) comes back without a size on iOS (docs/guide/element-queries.md): the rect is the way to measure.
        name: 'query: fields and boundingClientRect',
        run: async () => {
          await new Promise<void>((resolve, reject) =>
            element().fields({ id: true }, (res) => (res && 'id' in res ? resolve() : reject(new Error(`fields ${JSON.stringify(res)}`)))),
          );
          await new Promise<void>((resolve, reject) =>
            element().invoke({
              method: 'boundingClientRect',
              success: (res) => {
                const rect = res as { width?: number; height?: number };
                if (Number(rect.width) > 0 && Number(rect.height) > 0) resolve();
                else reject(new Error(`rect ${JSON.stringify(res)}`));
              },
              fail: (err) => reject(new Error(`invoke failed ${JSON.stringify(err)}`)),
            }),
          );
        },
      },
      {
        name: 'query: path',
        run: () =>
          new Promise<void>((resolve, reject) =>
            element().path((res) => (Array.isArray(res) && res.length > 0 ? resolve() : reject(new Error(`path ${JSON.stringify(res)}`)))),
          ),
      },
      {
        name: 'query: lynxSelectAll',
        run: () =>
          new Promise<void>((resolve, reject) =>
            lynxSelectAll('.selfcheck-probe').fields({ size: true }, (res) =>
              res && res.length >= 3 ? resolve() : reject(new Error(`matched ${res?.length ?? 'nothing'}`)),
            ),
          ),
      },
      {
        name: 'observer: LynxIntersectionObserver',
        run: () =>
          new Promise<void>((resolve, reject) => {
            const stop = this.visibility.observe(element(), (entry) => {
              stop();
              if (entry.isIntersecting) resolve();
              else reject(new Error(`ratio ${entry.intersectionRatio}`));
            });
          }),
      },
      {
        name: 'observer: (uiappear)',
        run: async () => {
          this.exposure.resumeExposure();
          this.exposure.setObserverFrameRate({ forExposureCheck: 20 });
          await until(() => this.appeared() !== undefined, 'the event never came');
        },
      },
      {
        name: 'observer: @defer (on viewport)',
        run: () => until(() => deferred(), 'the block stayed on its placeholder'),
      },
      {
        name: 'session storage',
        run: async () => {
          const seen: unknown[] = [];
          const stop = this.sessionStorage.subscribe('selfcheck', (value) => seen.push(value));
          this.sessionStorage.set('selfcheck', 'one');
          expect((await this.sessionStorage.get('selfcheck')) === 'one', 'get after set');
          await until(() => seen.includes('one'), 'subscriber never told');
          stop();
          const missing = await this.sessionStorage.get('selfcheck-none');
          expect(!missing, `a missing key gave ${JSON.stringify(missing)}`);
        },
      },
      {
        // Stopping one subscriber leaves the others on the same key alone, whichever came first.
        name: 'session storage unsubscribe',
        run: async () => {
          for (const stopped of [0, 1]) {
            const key = `selfcheck-stop-${stopped}`;
            const seen: unknown[][] = [[], []];
            const stops = seen.map((values) => this.sessionStorage.subscribe(key, (value) => values.push(value)));
            stops[stopped]!();
            this.sessionStorage.set(key, 'after');
            await until(() => seen[1 - stopped]!.includes('after'), `the other subscriber was stopped too (${stopped})`);
            await sleep(500);
            expect(seen[stopped]!.length === 0, `a stopped subscriber was still told (${stopped})`);
            stops[1 - stopped]!();
          }
        },
      },
      {
        name: 'global events',
        run: async () => {
          const got: unknown[] = [];
          const stop = this.globalEvents.listen('selfcheck-event', (payload) => got.push(payload));
          const latest = this.globalEvents.latest<string>('selfcheck-latest');
          this.globalEvents.emit('selfcheck-event', ['hello']);
          this.globalEvents.emit('selfcheck-latest', ['newest']);
          await until(() => got.length > 0 && latest() === 'newest', 'the emitted events never arrived');
          expect(got[0] === 'hello', `payload ${JSON.stringify(got[0])}`);
          stop();
        },
      },
      {
        name: 'query: lynxSelectRoot and lynxSelectUniqueID',
        run: async () => {
          const width = (node: LynxNodesQuery): Promise<number> =>
            new Promise((resolve, reject) =>
              node.invoke({
                method: 'boundingClientRect',
                success: (res) => resolve(Number((res as { width?: number }).width)),
                fail: (err) => reject(new Error(`rect failed ${JSON.stringify(err)}`)),
              }),
            );
          expect((await width(lynxSelectRoot())) > 0, 'the root has no width');
          await until(() => this.appeared() !== undefined, 'no unique id to look up');
          expect((await width(lynxSelectUniqueID(this.appeared()!))) === 60, 'the unique id found another element');
          await new Promise<void>((resolve, reject) =>
            lynxSelectRoot().path((res) => (res ? resolve() : reject(new Error('no path for the root')))),
          );
        },
      },
      {
        name: 'query: setNativeProps',
        run: async () => {
          // The second probe, so the others keep the size the other checks read.
          const own = (): ShadowElement => asLynxElement(this.resized().nativeElement);
          const height = (): Promise<number> =>
            new Promise((resolve, reject) =>
              own().invoke({
                method: 'boundingClientRect',
                success: (res) => resolve(Number((res as { height?: number }).height)),
                fail: (err) => reject(new Error(`rect failed ${JSON.stringify(err)}`)),
              }),
            );
          lynxSelectAll('.selfcheck-resized').setNativeProps({ height: '36px' });
          await sleep(300);
          const first = await height();
          expect(first === 36, `lynxSelectAll left it ${first} high`);
          own().setNativeProps({ height: '30px' });
          await sleep(300);
          const second = await height();
          expect(second === 30, `the element's own left it ${second} high`);
        },
      },
      {
        // No native engine runs a UI method on several nodes. If one starts to, undeprecate it.
        name: 'query: lynxSelectAll invoke is refused',
        run: () =>
          new Promise<void>((resolve, reject) =>
            lynxSelectAll('.selfcheck-probe').invoke({
              method: 'boundingClientRect',
              success: () => reject(new Error('it succeeded')),
              fail: () => resolve(),
            }),
          ),
      },
      {
        name: 'main thread API',
        run: async () => {
          this.sessionStorage.set('selfcheck-from-background', { from: 'background' });
          await this.sessionStorage.get('selfcheck-from-background');
          const failures = await runOnMainThread(probeMainThreadApi)();
          expect(failures === '', `on the Main Thread: ${failures}`);
          const written = await this.sessionStorage.get<{ from?: string }>('selfcheck-main-thread');
          expect(written?.from === 'main', `the Background Thread read ${JSON.stringify(written)}`);
        },
      },
      {
        name: 'global events: a stopped listener',
        run: async () => {
          const stopped: unknown[] = [];
          const kept: unknown[] = [];
          const stop = this.globalEvents.listen('selfcheck-stop', (payload) => stopped.push(payload));
          const stopKept = this.globalEvents.listen('selfcheck-stop', (payload) => kept.push(payload));
          stop();
          this.globalEvents.emit('selfcheck-stop', ['after']);
          await until(() => kept.length > 0, 'the other listener was stopped too');
          stopKept();
          expect(stopped.length === 0, 'a stopped listener was still told');
        },
      },
      {
        name: 'foreground signal',
        run: () => expect(this.foreground() === true, 'not in the foreground'),
      },
      {
        name: 'performance',
        run: () => {
          const stop = this.performance.observe(['pipeline'], () => {});
          this.performance.profileStart('selfcheck');
          this.performance.profileMark('selfcheck-mark');
          this.performance.profileEnd();
          expect(typeof this.performance.profileFlowId() === 'number', 'flow id');
          expect(typeof this.performance.isProfileRecording() === 'boolean', 'recording flag');
          stop();
        },
      },
      {
        name: 'requestAnimationFrame',
        run: async () => {
          let frames = 0;
          lynxRequestAnimationFrame(() => frames++);
          await until(() => frames === 1, 'the frame never ran');
          let cancelled = 0;
          lynxCancelAnimationFrame(lynxRequestAnimationFrame(() => cancelled++));
          await sleep(200);
          expect(cancelled === 0, 'a cancelled frame ran');
        },
      },
      {
        name: 'error handler',
        run: () => new LynxErrorHandler().handleError(new Error('device-tests deliberate error')),
      },
      {
        name: 'native modules',
        run: () => {
          const modules = inContext(() => this.injector.get(LYNX_NATIVE_MODULES));
          expect(typeof modules === 'object', 'LYNX_NATIVE_MODULES is not an object');
          expect(inContext(() => injectNativeBridge()) !== undefined, 'the host has no bridge');
          expect(inContext(() => injectNativeModule('bridge')) !== undefined, 'injectNativeModule("bridge")');
          const fake = createEnvironmentInjector([provideLynxNativeModules({ fake: 7 })], this.environment);
          expect(inContext(() => injectNativeModule('fake'), fake) === 7, 'a provided fake module');
        },
      },
      {
        name: 'op logging',
        run: async () => {
          const lines: string[] = [];
          enableLynxOpLogging({ sink: (line) => lines.push(line) });
          try {
            this.ticks.update((n) => n + 1);
            await until(() => lines.some((line) => line.includes('flush')), 'no flush was logged');
            await whenFlushed();
          } finally {
            disableLynxOpLogging();
          }
        },
      },
      {
        name: 'threads and system info',
        run: () => {
          expect(!isMainThread() && isBackgroundThread(), 'not on the Background Thread');
          const info = inContext(() => injectSystemInfo());
          expect(info === this.injector.get(LYNX_SYSTEM_INFO), 'two reads differ');
          expect(info.platform === 'iOS' || info.platform === 'Android', `platform ${info.platform}`);
          expect(info.pixelRatio > 0 && info.pixelWidth > 0, 'no screen size');
        },
      },
      {
        name: 'shared modules',
        run: () => {
          expect(DEFAULT_SHARED_MODULES.length > 0, 'no default modules');
          expect(!hasSharedModule('selfcheck-module'), 'present before publishing');
          publishSharedModule('selfcheck-module', { answer: 42 });
          expect(hasSharedModule('selfcheck-module'), 'missing after publishing');
          expect((readSharedModule('selfcheck-module') as { answer: number }).answer === 42, 'read back');
          expect(typeof sharedModuleKey('selfcheck-module') === 'symbol', 'key');
          expect(sharedModuleExpression('selfcheck-module').includes('selfcheck-module'), 'expression');
        },
      },
      {
        name: 'fetchBundle and loadBundleScript',
        run: async () => {
          expect(hasFetchBundle(), 'no lynx.fetchBundle');
          expect(typeof bundlePublicPath() === 'string', 'no public path');
          const bundle = await fetchBundle(`${REMOTE_CARD}?selfcheck=1`);
          const exports = loadBundleScript<Record<string, unknown>>('background', bundle.name);
          expect(Object.keys(exports).length > 0, 'the bundle exported nothing');
        },
      },
      {
        name: 'fetch shim is installed',
        // provideLynxHttpClient() put it there at boot: a second install changes nothing.
        run: () => expect(installStreamlessFetchShim() === false, 'installed a second time'),
      },
      {
        name: 'WebSocket echo',
        run: () =>
          new Promise<void>((resolve, reject) => {
            const socket = new WebSocket(lynxAssetUrl('ws').replace(/^http/, 'ws'));
            socket.onopen = () => socket.send('ping');
            socket.onmessage = (event: { data: unknown }) => {
              socket.close();
              if (event.data === 'echo: ping') resolve();
              else reject(new Error(`got ${JSON.stringify(event.data)}`));
            };
            socket.onerror = () => reject(new Error('the socket failed'));
          }),
      },
    ];
  }
}
