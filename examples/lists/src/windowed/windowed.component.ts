import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  type OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';

import { asLynxElement, LynxVirtualFor } from 'ng-lynx';
import {
  LYNX_ELEMENTS,
  type LynxListScrollEvent,
  type LynxListScrollStateChangeEvent,
} from 'ng-lynx/elements';

interface Row {
  id: number;
  name: string;
}

const ROW_COUNT = 5000;
/** Row height in px — must match `estimated-main-axis-size-px` on the list-item below. */
const ROW_HEIGHT = 48;

/**
 * Extra rows materialized **ahead, in the direction of travel**, on top of
 * `lynxVirtualForBufferSize`.
 *
 * A native `<list>` can only scroll as far as the rows that actually exist —
 * materialized content *is* its scrollable extent. So the materialized edge
 * is a hard wall a fling cannot cross, and the symmetric
 * `lynxVirtualForBufferSize` (60) put that wall only ~60 rows past the last
 * visible row, while a single hard fling covers roughly 200. Measured on
 * device: the fling pinned at row 241. Pinned, the list doesn't move, so no
 * `scroll` event fires and nothing asks for more rows.
 *
 * 250 gives a hard fling room to land without hitting the wall. It's
 * deliberately asymmetric — extending only the way the finger is going —
 * so the cost is one fling's worth of rows, not two. They stay while the list
 * rests: settling once took them away, and then any gap between `scroll` events
 * destroyed 250 rows and the next event built them again, even on a slow scroll
 * (a real iPhone showed the window flipping between `[0, 105)` and `[0, 355)`).
 */
const DIRECTIONAL_LOOKAHEAD_ROWS = 250;

/**
 * `scrolltolower` and `scrolltoupper` fire when fewer than this many rows are
 * left, so the window can grow before a fling reaches its edge. `scroll` alone
 * isn't enough: the list throttles it to one every 200 ms. With a tiny runway on
 * an iOS simulator, this doubled how far each fling got. A 50 ms
 * `scroll-event-throttle` made no difference, so it stays at the default.
 */
const EDGE_THRESHOLD_ROWS = 100;

/**
 * How many rows the top of the screen has to move back before that counts as turning
 * around, so a wobble doesn't swap the runway to the other side.
 */
const DIRECTION_SLOP_ROWS = 3;

/**
 * An edge of the window moves only once it would move this far. `attachedCells` and
 * `getVisibleCells` can disagree by a row, and without this that alone flips the window.
 */
const WINDOW_SLACK_ROWS = 20;

type AttachedCell = { itemKey?: string | number | null };

/**
 * The first and last row on screen, from `attachedCells`. A cell's row is its
 * `item-key` (the row id), not its `index`: `index` counts the `<list-item>`s
 * the list holds, so once the window has slid away from row 0 it no longer
 * matches the row. The web preview reports no `itemKey` (item keys reach the
 * list in its update info, not as attributes), so there this finds nothing
 * and the window doesn't slide.
 */
function rowRange(cells: readonly AttachedCell[] | undefined): [number, number] | undefined {
  const rows = (cells ?? [])
    .map((c) => (c.itemKey == null || c.itemKey === '' ? NaN : Number(c.itemKey)))
    .filter((row) => Number.isInteger(row));
  return rows.length ? [Math.min(...rows), Math.max(...rows)] : undefined;
}

/**
 * `LynxVirtualFor`: 5,000 rows, and the app decides which ones exist. It moves the window from
 * the list's own events, so it has full control and full responsibility. The Live prices tab's
 * `*lynxLazyFor` needs none of this, so start there.
 *
 * Three rules make it work, each found on a device (docs/guide/virtual-lists.md has the story):
 *  - While the list scrolls the window only grows. Removing rows during a fling breaks its
 *    momentum. {@link WindowedScreen.correctWindow} trims it once scrolling has been quiet for
 *    200 ms, or at `scrollstatechange`'s "stationary", whichever is first.
 *  - The window reaches far ahead in the direction of travel
 *    ({@link DIRECTIONAL_LOOKAHEAD_ROWS}). The list can't scroll to a row that doesn't exist,
 *    so its edge is a wall, and a fling faster than 250 rows still stops at it.
 *  - The edge events ask for more rows before a fling gets there ({@link EDGE_THRESHOLD_ROWS}).
 */
@Component({
  selector: 'app-windowed',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxVirtualFor],
  template: `
    <view class="demo-body">
      <text class="demo-text">The older way, for when the app has to choose which rows exist. Live prices does it for you.</text>
      <text class="demo-status">{{ materializedCount() }} of {{ rowCount }} rows built, {{ windowStart() }} to {{ windowEnd() }}</text>

      <list
        #listRef
        class="list"
        list-type="single"
        [span-count]="1"
        scroll-orientation="vertical"
        [need-visible-item-info]="true"
        [upper-threshold-item-count]="EDGE_THRESHOLD_ROWS"
        [lower-threshold-item-count]="EDGE_THRESHOLD_ROWS"
        (scroll)="onScroll($event)"
        (scrolltoupper)="onScroll($event)"
        (scrolltolower)="onScroll($event)"
        (scrollstatechange)="onScrollStateChange($event)"
      >
        <ng-template
          lynxVirtualFor
          let-row
          #virtualRows="lynxVirtualFor"
          [lynxVirtualForOf]="rows"
          [lynxVirtualForTrackBy]="trackById"
          [lynxVirtualForInitialCount]="30"
          [lynxVirtualForBufferSize]="60"
        >
          <list-item [attr.item-key]="row.id" [estimated-main-axis-size-px]="ROW_HEIGHT">
            <text class="row-label">#{{ row.id }} {{ row.name }}</text>
          </list-item>
        </ng-template>
      </list>
    </view>
  `,
})
export class WindowedScreen implements AfterViewInit, OnDestroy {
  @ViewChild('virtualRows') virtualRows!: LynxVirtualFor<Row>;
  @ViewChild('listRef') listRef!: ElementRef;

  readonly rowCount = ROW_COUNT;
  protected readonly ROW_HEIGHT = ROW_HEIGHT;
  protected readonly EDGE_THRESHOLD_ROWS = EDGE_THRESHOLD_ROWS;
  readonly rows: Row[] = Array.from({ length: ROW_COUNT }, (_, i) => ({
    id: i,
    name: `item ${i}`,
  }));

  readonly windowStart = signal(0);
  readonly windowEnd = signal(0);
  readonly materializedCount = computed(() => this.windowEnd() - this.windowStart());

  /** How long a gap in `scroll` events counts as "scrolling has stopped" — see the class doc comment. */
  private static readonly SETTLE_DEBOUNCE_MS = 200;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;

  /** Which way the list last travelled, which is where the runway goes. */
  private goingDown = true;

  /** The furthest the top of the screen got in that direction. */
  private furthestRow = 0;

  /** First and last row on screen at the last `scroll` event, from its `attachedCells`. */
  private lastRows: [number, number] | undefined;

  trackById = (_index: number, row: Row): number => row.id;

  ngOnDestroy(): void {
    clearTimeout(this.settleTimer);
  }

  ngAfterViewInit(): void {
    this.windowStart.set(this.virtualRows.materializedRange.start);
    this.windowEnd.set(this.virtualRows.materializedRange.end);
  }

  /**
   * Re-centre the materialized window on whatever is now on screen.
   *
   * **`attachedCells` is only there with `need-visible-item-info`.** Lynx
   * documents it as off by default, and without it a `scroll` payload carries
   * `scrollLeft, scrollTop, scrollWidth, scrollHeight, listWidth, listHeight,
   * deltaX, deltaY, eventSource` and nothing else (probed on an iOS simulator
   * and an Android emulator before the attribute was set here). The code then
   * hit `if (!cells?.length) return;` on *every* event and never shifted the
   * window: the list silently refused to scroll past its initial 30 rows, with
   * no error anywhere.
   *
   * So the template sets `[need-visible-item-info]="true"`, and the geometry
   * that's always present stays as the fallback: scroll offset over row height
   * gives the first visible index, and the viewport height gives how many
   * follow.
   *
   * Row height is the declared {@link ROW_HEIGHT}, **not** `scrollHeight /
   * rowCount`. That derivation is the tempting one and it's wrong here: on a
   * virtualized list `scrollHeight` describes only the *materialized* content,
   * not all 5,000 rows, so dividing by the full count under-estimates row
   * height, which over-estimates the visible range, which materializes more
   * rows, which grows `scrollHeight` again — a feedback loop. Measured on
   * device it ratcheted the window from 30 up to 146 rows and climbing,
   * quietly defeating the bounded-window property this example exists to show.
   */
  onScroll(event: LynxListScrollEvent): void {
    if (!this.virtualRows) return;

    const d = event.detail as unknown as { scrollTop?: number; listHeight?: number };
    const scrollTop = d.scrollTop ?? 0;

    let first: number;
    let last: number;
    const rows = rowRange(event.detail.attachedCells);
    if (rows) {
      this.lastRows = rows;
      [first, last] = rows;
    } else {
      // Guard against the pre-layout frame where the viewport is still 0-high.
      const listHeight = d.listHeight ?? 0;
      if (listHeight <= 0) return;
      first = Math.floor(scrollTop / ROW_HEIGHT);
      last = Math.ceil((scrollTop + listHeight) / ROW_HEIGHT);
    }

    this.trackDirection(first);
    this.applyRange(first, last, false);

    // Every `scroll` event pushes the correction back out — it only actually
    // runs once events stop arriving for SETTLE_DEBOUNCE_MS, i.e. scrolling
    // has genuinely gone quiet. See the class doc comment for why this
    // doesn't rely on `scrollstatechange` reporting stationary reliably.
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.correctWindow(), WindowedScreen.SETTLE_DEBOUNCE_MS);
  }

  /**
   * A second, faster trigger for the same correction as the debounce timer —
   * harmless if both fire for the same settle (the second call is a no-op:
   * `updateVisibleRange` only touches the DOM when the computed window
   * actually differs from the current one). `state === 1` is "stationary"
   * (docs/guide/lists.md).
   */
  protected onScrollStateChange(event: LynxListScrollStateChangeEvent): void {
    if (event.detail.state === 1) this.correctWindow();
  }

  /**
   * Ask the native `<list>` directly for what's attached *right now* and
   * shrink-and-replace the window to match — safe here because scrolling has
   * (by construction of the two callers above) actually stopped, unlike
   * every `onScroll` call, which only ever grows.
   *
   * Android (Explorer 4.1) answers with a bare array of cells that carry
   * geometry only (`itemKey: null`, `index: -1`), so there the rows come from
   * the last `scroll` event's `attachedCells` instead. Without that fallback
   * the window never shrank on Android.
   */
  private correctWindow(): void {
    if (!this.virtualRows || !this.listRef) return;
    const settle = (rows: [number, number] | undefined) => {
      if (rows) this.applyRange(rows[0], rows[1], true);
    };
    asLynxElement(this.listRef.nativeElement).invoke({
      method: 'getVisibleCells',
      fail: () => settle(this.lastRows),
      success: (res) => {
        const cells = Array.isArray(res) ? res : (res as { attachedCells?: AttachedCell[] } | undefined)?.attachedCells;
        settle(rowRange(cells as AttachedCell[] | undefined) ?? this.lastRows);
      },
    });
  }

  /**
   * Which way the list is travelling, from the rows on screen. Not from `scrollTop`:
   * it counts only what's materialized above, so removing rows there lowers it while
   * the same rows stay on screen. Read as scrolling up, that grew the window back, the
   * next settle trimmed it, and it flipped between two values with nobody touching the
   * screen. The same rows now always give the same window, so nothing the list says
   * about our own changes can move it.
   */
  private trackDirection(first: number): void {
    const moved = first - this.furthestRow;
    if (this.goingDown ? moved > 0 : moved < 0) {
      this.furthestRow = first;
    } else if (Math.abs(moved) >= DIRECTION_SLOP_ROWS) {
      this.goingDown = !this.goingDown;
      this.furthestRow = first;
    }
  }

  /**
   * The window around the rows on screen, with the runway ahead in the direction
   * of travel — see DIRECTIONAL_LOOKAHEAD_ROWS. `updateVisibleRange` clamps to the
   * array bounds, so a negative start or an end past the last row is fine.
   *
   * `shrink` is only true from `correctWindow`: see the class doc comment for why
   * removing off-screen rows mid-gesture regressed how far a fling could travel.
   * Both ask for the same range, so settling only trims what's behind.
   */
  private applyRange(first: number, last: number, shrink: boolean): void {
    this.virtualRows.updateVisibleRange(
      this.goingDown ? first : first - DIRECTIONAL_LOOKAHEAD_ROWS,
      this.goingDown ? last + DIRECTIONAL_LOOKAHEAD_ROWS : last,
      { shrink, minChange: WINDOW_SLACK_ROWS },
    );
    this.windowStart.set(this.virtualRows.materializedRange.start);
    this.windowEnd.set(this.virtualRows.materializedRange.end);
  }
}
