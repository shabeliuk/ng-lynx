import type { ElementRef } from '@angular/core';
import { asLynxElement } from 'ng-lynx';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** An element's laid-out rectangle, as the engine measured it. */
export function measure(element: ElementRef): Promise<Rect> {
  return new Promise((resolve, reject) =>
    asLynxElement(element.nativeElement).invoke({
      method: 'boundingClientRect',
      success: (rect) => resolve(rect as Rect),
      fail: (error) => reject(new Error(JSON.stringify(error))),
    }),
  );
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
