/**
 * `LynxLazyFor` — a `<list>` whose rows are built only when the list asks for
 * them. See docs/guide/virtual-lists.md.
 *
 * The directive tells the native `<list>` about every row up front: its
 * `item-key` and estimated size, through {@link LAZY_ROWS_ATTR}. So the list
 * knows its full extent and scrolls all of it. Only a window of rows is built
 * (Angular views, `ShadowElement`s, Main-Thread elements). When the list asks for
 * a row outside it, the Main Thread answers with an empty cell and reports which
 * rows the list holds ({@link LAZY_LIST_RANGE_EVENT}); the window moves there,
 * and the Main Thread refreshes the cell once its row arrives
 * (main-thread/src/list-apply.ts).
 *
 * `LynxVirtualFor` builds a window too, but the list only knows the built rows,
 * so a fling stops at the window's edge, and the app has to move the window from
 * `(scroll)`. Here the list itself drives it.
 *
 * The web preview's list isn't virtualized: it asks for every row at once and
 * never asks again. There, every row is built.
 */
import {
  Directive,
  type DoCheck,
  type EmbeddedViewRef,
  inject,
  Input,
  type IterableDiffer,
  IterableDiffers,
  type NgIterable,
  type OnDestroy,
  Renderer2,
  TemplateRef,
  type TrackByFunction,
  ViewContainerRef,
} from '@angular/core';

import {
  LAZY_LIST_RANGE_EVENT,
  LAZY_ROWS_ATTR,
  type LazyListRange,
  type LazyRows,
} from 'ng-lynx/internal/ops';

import { holdFlushes } from './flush.js';
import type { ShadowElement } from './shadow-element.js';
import { isWebPlatform } from './system-info.js';

declare const __DEV__: boolean;

// eslint-disable-next-line no-var
declare var lynx:
  | {
      getCoreContext?(): {
        addEventListener(type: string, listener: (event: { data: unknown }) => void): void;
      };
    }
  | null
  | undefined;

function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

function sameSizes(a: LazyRows['sizes'], b: LazyRows['sizes']): boolean {
  return a === b || (Array.isArray(a) && Array.isArray(b) && sameItems(a, b));
}

/** Template context for `*lynxLazyFor`, shaped like `@for`'s. @experimental */
export class LynxLazyForContext<T> {
  constructor(
    /** The row. */
    public $implicit: T,
    /** The row's index in the whole array, not among the built rows. */
    public index: number,
    /** How many rows there are, built or not. */
    public count: number,
  ) {}
  get first(): boolean {
    return this.index === 0;
  }
  get last(): boolean {
    return this.index === this.count - 1;
  }
  get even(): boolean {
    return this.index % 2 === 0;
  }
  get odd(): boolean {
    return !this.even;
  }
}

interface BuiltRow<T> {
  context: LynxLazyForContext<T>;
  view: EmbeddedViewRef<LynxLazyForContext<T>>;
}

/** The directive driving each lazy `<list>`, by the list's element id. */
const lazyLists = new Map<number, LynxLazyFor<unknown>>();

let channelInstalled = false;

function installChannel(): void {
  if (channelInstalled) return;
  const context = lynx?.getCoreContext?.();
  if (!context) return;
  channelInstalled = true;
  context.addEventListener(LAZY_LIST_RANGE_EVENT, (event) => {
    const range = event.data as LazyListRange;
    lazyLists.get(range.list)?.onListRange(range);
  });
}

function indexTrackBy(index: number): number {
  return index;
}

function collect<T>(iterable: NgIterable<T>): T[] {
  return Array.isArray(iterable) ? iterable.slice() : Array.from(iterable);
}

/**
 * Structural directive for the rows of a `<list>`, built only when the list
 * needs them: `*lynxLazyFor="let row of rows(); trackBy: trackById"`. Put it on
 * the `<list-item>`, the list's only content.
 *
 * Each row's `item-key` is `String(trackBy(index, row))`, and the directive sets
 * it: don't bind `[attr.item-key]`. Give `estimatedSize` (a number, or a function
 * of the row) so the list can place rows it hasn't built.
 *
 * @example
 * ```html
 * <list list-type="single" [span-count]="1" scroll-orientation="vertical">
 *   <list-item *lynxLazyFor="let row of rows(); trackBy: trackById; estimatedSize: 48">
 *     <text>{{ row.name }}</text>
 *   </list-item>
 * </list>
 * ```
 * @experimental
 */
@Directive({
  selector: '[lynxLazyFor][lynxLazyForOf]',
  standalone: true,
  exportAs: 'lynxLazyFor',
})
export class LynxLazyFor<T> implements DoCheck, OnDestroy {
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef<LynxLazyForContext<T>>);
  private readonly differs = inject(IterableDiffers);
  private readonly renderer = inject(Renderer2);

  /** The rows: an array or other iterable, as for `@for`. */
  @Input({ required: true }) lynxLazyForOf: NgIterable<T> | null | undefined;

  /**
   * Each row's identity, which also becomes its `item-key`. Defaults to the index,
   * which only suits rows that never move: give one for anything else.
   */
  @Input() lynxLazyForTrackBy: TrackByFunction<T> = indexTrackBy;

  /**
   * Each row's `estimated-main-axis-size-px`: one number for every row, or a
   * function of the row. The list sizes rows it hasn't built with it.
   */
  @Input() lynxLazyForEstimatedSize: number | ((index: number, row: T) => number) | undefined;

  /** Rows kept built beyond those the list holds, on each side. */
  @Input() lynxLazyForBuffer = 20;

  /** Rows built for the first frame, before the list has asked for any. */
  @Input() lynxLazyForInitialCount = 20;

  /**
   * The shortest time between two moves of the window, in milliseconds. A hard fling
   * reports a new range every few milliseconds, and each move is a batch of creates and
   * destroys; the engine warns (code 20401) past 800 calls of one method in 5 seconds.
   * The newest range always wins, so the list ends on the right rows. 0 moves it at every
   * report.
   */
  @Input() lynxLazyForThrottle = 50;

  private differ?: IterableDiffer<T>;
  private items: T[] = [];
  private keys: string[] = [];
  private list: ShadowElement | null = null;
  /** Whether the list drives the window. Not in the web preview, or outside a `<list>`. */
  private lazy = false;
  private attached = false;
  private version = 0;
  private sentSize: unknown;
  /** The rows the Main Thread was last told about. */
  private announced: LazyRows | undefined;
  private windowStart = 0;
  private windowEnd = 0;
  private readonly built = new Map<string, BuiltRow<T>>();
  private lastMove = 0;
  private waiting: LazyListRange | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  static ngTemplateContextGuard<T>(_dir: LynxLazyFor<T>, ctx: unknown): ctx is LynxLazyForContext<T> {
    return true;
  }

  /** The rows built right now, as `[start, end)` indices — for a status readout or a test. */
  get builtRange(): { start: number; end: number } {
    return { start: this.windowStart, end: this.windowEnd };
  }

  ngDoCheck(): void {
    if (!this.attached) this.attach();

    const iterable = this.lynxLazyForOf ?? [];
    if (!this.differ) this.differ = this.differs.find(iterable).create(this.lynxLazyForTrackBy);
    const first = this.version === 0;
    const changes = this.differ.diff(iterable);
    const sizeChanged = this.lynxLazyForEstimatedSize !== this.sentSize;
    if (!first && !changes && !sizeChanged) return;

    if (first || changes) {
      this.items = collect(iterable);
      this.keys = this.items.map((row, i) => String(this.lynxLazyForTrackBy(i, row)));
      if (__DEV__) this.checkKeys();
    }
    const count = this.items.length;
    if (!this.lazy) {
      this.windowStart = 0;
      this.windowEnd = count;
    } else if (first) {
      this.windowStart = 0;
      this.windowEnd = Math.min(count, this.lynxLazyForInitialCount);
    } else {
      this.windowEnd = Math.min(this.windowEnd, count);
      this.windowStart = Math.min(this.windowStart, this.windowEnd);
    }
    this.sentSize = this.lynxLazyForEstimatedSize;
    if (this.lazy) this.announce();
    else this.version++;
    this.applyWindow(false);
  }

  /**
   * The Main Thread's report of which rows the list holds or asked for. Moves the
   * window once those rows come within half a buffer of its edge, so it moves in
   * steps rather than a row at a time, and when the window has grown far bigger
   * than those rows.
   */
  onListRange(range: LazyListRange): void {
    if (range.version !== this.version) return;
    const wait = this.lastMove + this.lynxLazyForThrottle - Date.now();
    if (wait <= 0 && this.timer === undefined) {
      this.moveWindow(range);
      return;
    }
    // Too soon after the last move: keep the newest range for when the time is up.
    this.waiting = range;
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      const latest = this.waiting;
      this.waiting = undefined;
      if (latest && latest.version === this.version) this.moveWindow(latest);
    }, Math.max(0, wait));
  }

  private moveWindow(range: LazyListRange): void {
    const count = this.items.length;
    const start = Math.max(0, Math.min(range.start, range.end));
    const end = Math.min(count - 1, Math.max(range.start, range.end));
    if (end < start) return;
    const buffer = Math.max(0, this.lynxLazyForBuffer);
    const margin = Math.floor(buffer / 2);
    const lowOk = this.windowStart === 0 ? start >= 0 : start >= this.windowStart + margin;
    const highOk = this.windowEnd === count ? end < count : end < this.windowEnd - margin;
    // A window much bigger than the rows the list holds, left from a report that
    // spanned more (the list asked for many cells, then kept a screen), shrinks.
    const oversized = this.windowEnd - this.windowStart > end - start + 1 + 3 * buffer;
    if (lowOk && highOk && !oversized) return;
    this.windowStart = Math.max(0, start - buffer);
    this.windowEnd = Math.min(count, end + 1 + buffer);
    this.lastMove = Date.now();
    // One batch for the whole move: each row's detectChanges() would otherwise flush.
    holdFlushes(() => this.applyWindow(true));
  }

  private attach(): void {
    const anchor = this.viewContainer.element.nativeElement as ShadowElement;
    const parent = this.renderer.parentNode(anchor) as ShadowElement | null;
    this.attached = true;
    if (parent?.type !== 'list') {
      if (__DEV__) {
        console.warn(
          '[ng-lynx] lynxLazyFor only builds rows lazily as the direct content of a <list>; '
            + 'here it builds every row.',
        );
      }
      return;
    }
    this.list = parent;
    if (isWebPlatform()) return;
    this.lazy = true;
    installChannel();
    lazyLists.set(parent.id, this as LynxLazyFor<unknown>);
  }

  /**
   * Tell the Main Thread every row's key and size, unless it knows them already: new
   * values in a row change neither, and for a long list this is most of the batch.
   */
  private announce(): void {
    const size = this.lynxLazyForEstimatedSize;
    const sizes = typeof size === 'function' ? this.items.map((row, i) => size(i, row)) : size;
    const known = this.announced;
    if (known && sameItems(known.keys, this.keys) && sameSizes(known.sizes, sizes)) return;
    const rows: LazyRows = { version: ++this.version, keys: this.keys };
    if (sizes != null) rows.sizes = sizes;
    this.announced = rows;
    this.renderer.setProperty(this.list, LAZY_ROWS_ATTR, rows);
  }

  private checkKeys(): void {
    const seen = new Set<string>();
    for (const key of this.keys) {
      if (seen.has(key)) {
        console.warn(
          `[ng-lynx] lynxLazyFor: two rows have the item-key "${key}". The native <list> rejects `
            + 'duplicate keys; give lynxLazyForTrackBy a unique value per row.',
        );
        return;
      }
      seen.add(key);
    }
  }

  /**
   * Build the rows in the window and drop the rest. In a lazy list the Main
   * Thread places rows by key, so new rows are just appended and nothing moves.
   * Outside change detection (a range report), new rows are checked here so their
   * bindings go out in the same batch as their elements.
   */
  private applyWindow(outsideChangeDetection: boolean): void {
    const wanted = new Set<string>();
    for (let index = this.windowStart; index < this.windowEnd; index++) wanted.add(this.keys[index]!);

    for (const [key, row] of this.built) {
      if (wanted.has(key)) continue;
      const position = this.viewContainer.indexOf(row.view);
      if (position !== -1) this.viewContainer.remove(position);
      this.built.delete(key);
    }

    const count = this.items.length;
    for (let index = this.windowStart; index < this.windowEnd; index++) {
      const key = this.keys[index]!;
      const item = this.items[index] as T;
      const row = this.built.get(key);
      if (row) {
        row.context.$implicit = item;
        row.context.index = index;
        row.context.count = count;
        if (!this.lazy) {
          const position = index - this.windowStart;
          if (this.viewContainer.indexOf(row.view) !== position) this.viewContainer.move(row.view, position);
        }
        continue;
      }
      const context = new LynxLazyForContext<T>(item, index, count);
      const view = this.viewContainer.createEmbeddedView(
        this.template,
        context,
        this.lazy ? undefined : { index: index - this.windowStart },
      );
      this.tagRow(view, key);
      if (outsideChangeDetection) view.detectChanges();
      this.built.set(key, { context, view });
    }
  }

  /** Set the row's `item-key`, which is how the Main Thread matches it to its slot. */
  private tagRow(view: EmbeddedViewRef<LynxLazyForContext<T>>, key: string): void {
    const root = (view.rootNodes as ShadowElement[]).find((node) => node.kind === 'element');
    if (!root) return;
    if (__DEV__ && this.lazy && root.type !== 'list-item') {
      console.warn(`[ng-lynx] lynxLazyFor's rows must be <list-item> elements, not <${root.type}>.`);
    }
    this.renderer.setAttribute(root, 'item-key', key);
  }

  ngOnDestroy(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.built.clear();
    if (!this.list || !this.lazy) return;
    if (lazyLists.get(this.list.id) === (this as LynxLazyFor<unknown>)) lazyLists.delete(this.list.id);
    this.renderer.removeAttribute(this.list, LAZY_ROWS_ATTR);
  }
}
