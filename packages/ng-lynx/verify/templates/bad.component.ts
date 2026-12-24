/**
 * The other half of `verify:element-templates`: each binding here is wrong, and
 * the check expects ngc to report every one of them.
 */
import { Component, Directive, type EventEmitter, Input } from '@angular/core';
import { LynxLazyFor } from 'ng-lynx';
import { LYNX_ELEMENTS, LynxAnimaxView, LynxStandardElement, type LynxEvent } from 'ng-lynx/elements';

/**
 * As in ok.component.ts, for a native element of the app's own: a directive that
 * extends `LynxStandardElement`, so its attributes and events are typed too.
 */
@Directive({ selector: 'map-view', standalone: true, outputs: ['regionchange'] })
export class MapView extends LynxStandardElement {
  get regionchange(): EventEmitter<LynxEvent<{ latitude: number; longitude: number; zoom: number }>> {
    return this.event('regionchange');
  }
  @Input() set zoom(v: number | undefined) {
    this.setAttr('zoom', v);
  }
}

@Component({
  selector: 'app-bad',
  standalone: true,
  imports: [LYNX_ELEMENTS, LynxAnimaxView, MapView, LynxLazyFor],
  template: `
    <view [hardware-layer]="'yes'"></view>
    <image image-config="RGB_888"></image>
    <list [scroll-event-throttle]="'fast'"></list>
    <input set-soft-input-mode="adjust" />
    <input (input)="takesString($event.detail.inputType)" />
    <transfer-view [transfer-id]="7"></transfer-view>
    <list (listanimationupdate)="takesString($event.detail.progress)"></list>
    <view [consume-slide-event]="[30, 60]"></view>
    <list><list-item *lynxLazyFor="let row of rows"><text>{{ row.nmae }}</text></list-item></list>
    <animax-view [speed]="'fast'"></animax-view>
    <animax-view objectfit="stretch"></animax-view>
    <animax-view (update)="takesString($event.detail.current)"></animax-view>
    <animax-view (error)="takesString($event.detail.data)"></animax-view>
    <map-view [zoom]="'close'"></map-view>
    <map-view (regionchange)="takesString($event.detail.zoom)"></map-view>
  `,
})
export class BadComponent {
  rows: { id: number; name: string }[] = [];
  takesString(_: string): void {}
}
