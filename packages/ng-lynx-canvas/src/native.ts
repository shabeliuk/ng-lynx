/**
 * What the native halves (ios/, android/) and this package's JavaScript say to each other.
 * Change one and the other two have to follow.
 */

/** The name both native halves register their module under. */
export const NATIVE_MODULE = 'NgLynxCanvas';

/**
 * The native module. Lynx calls it on the Background Thread, synchronously, and that's the thread
 * that draws: the UI thread only shows the finished picture. Answers are JSON.
 */
export interface NativeCanvas {
  /** `{ "ok": true }`, or `{ "ok": false, "error": "…" }` while the element has no surface. */
  create(id: string, antialias: boolean): string;
  /** Runs recorded commands. With `present`, shows the frame. */
  execute(id: string, words: ArrayBuffer, strings: string[], present: boolean): void;
  /** One question about the context. The answer is `{ "v": … }`. */
  query(id: string, name: string, args: number[], text: string): string;
  /** Decodes a PNG or JPEG for `texImage2D`: `{ "id": 1, "width": …, "height": … }`. */
  decodeImage(id: string, bytes: ArrayBuffer): string;
  destroy(id: string): void;
}
