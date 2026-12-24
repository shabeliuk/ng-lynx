/**
 * Template type test for `ng-lynx/elements`: compiled with `strictTemplates` by
 * `npm run verify:element-templates`, never run. Binds the attributes and events
 * typed from `@lynx-js/types` that used to need `NO_ERRORS_SCHEMA`.
 */
import { Component, Directive, type EventEmitter, Input } from '@angular/core';
import { LynxLazyFor } from 'ng-lynx';
import {
  LYNX_ELEMENTS,
  LynxAnimaxView,
  LynxStandardElement,
  type LynxAnimaxErrorEvent,
  type LynxEvent,
  type LynxListAnimationEvent,
  type LynxListAnimationUpdateEvent,
} from 'ng-lynx/elements';

/**
 * The pattern docs/guide/typed-templates.md gives for a native element of the app's own: a directive that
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
  selector: 'app-ok',
  standalone: true,
  imports: [LYNX_ELEMENTS, LynxAnimaxView, MapView, LynxLazyFor],
  template: `
    <view
      [consume-slide-event]="[[-30, 30]]"
      [block-native-event-areas]="[['0px', '0px', '100%', '40px']]"
      [event-through]="true"
      [event-through-active-regions]="[['0%', '0%', '50%', '100%']]"
      [native-interaction-enabled]="false"
      [ios-enable-simultaneous-touch]="true"
      [enable-touch-pseudo-propagation]="true"
      [focusable]="true"
      [hardware-layer]="true"
      [accessibility-enable-tap]="true"
      [accessibility-auto-scroll-if-focused]="true"
      [android-accessibility-keep-focused]="true"
    ></view>
    <text [android-emoji-compat]="true" [text-fake-bold]="true">Hi</text>
    <image
      src="a.png"
      image-config="RGB_565"
      [cap-insets-scale]="2"
      [defer-src-invalidation]="true"
      (startplay)="played = $event.type"
      (currentloopcomplete)="played = $event.type"
      (finalloopcomplete)="played = $event.type"
    ></image>
    <list
      [scroll-event-throttle]="50"
      [item-snap]="{ factor: 0, offset: 0 }"
      [bounces]="false"
      (listanimationstart)="onAnimation($event)"
      (listanimationend)="onAnimation($event)"
      (listanimationcancel)="onAnimation($event)"
      (listanimationupdate)="onUpdate($event)"
    ></list>
    <input [confirm-enter]="true" set-soft-input-mode="resize" [ios-auto-correct]="false" [ios-spell-check]="false" [android-fullscreen-mode]="false" />
    <textarea type="email" (input)="played = $event.detail.inputType === 'paste' ? 'pasted' : 'typed'"></textarea>
    <transfer-view transfer-id="player" [attr.data-title]="played"><text>shown by the host</text></transfer-view>
    <overlay [always-show]="false" android-overlay-scope="fragment" [ios-follow-mode-edge]="true" nest-scroll="#inner"></overlay>
    <scroll-coordinator ios-scroll-exclude="A,B" [ios-scroll-view-filter]="0.3" [android-consume-gesture]="true"></scroll-coordinator>
    <blur-view [experimental-update-blur-radius]="true"></blur-view>
    <webview [ios-hide-keyboard-accessory-view]="true" [params]="{ a: 1 }" initjs="1" [cookies]="[{ name: 'a', value: 'b' }]" [use-osr]="false"></webview>
    <animax-view
      src="a.json"
      [autoplay]="true"
      [speed]="0.5"
      [loop-count]="2"
      [auto-reverse]="true"
      objectfit="contain"
      (ready)="progress = $event.detail.total"
      (update)="progress = $event.detail.current"
      (completion)="progress = $event.detail.loopIndex"
      (error)="onAnimaxError($event)"
      (taplayers)="played = $event.detail.layerList.join()"
      (tap)="played = $event.type"
    ></animax-view>
    <map-view [zoom]="12" (regionchange)="progress = $event.detail.zoom" (tap)="played = $event.type"></map-view>
    <list>
      <list-item *lynxLazyFor="let row of rows; trackBy: byId; estimatedSize: sizeOf; buffer: 30; let i = index; let last = last">
        <text>{{ row.name.toUpperCase() }} {{ i + 1 }} {{ last ? 'end' : '' }}</text>
      </list-item>
    </list>
  `,
})
export class OkComponent {
  rows: { id: number; name: string }[] = [];
  byId = (_index: number, row: { id: number }): number => row.id;
  sizeOf = (_index: number, row: { name: string }): number => (row.name.length > 20 ? 72 : 48);
  played = '';
  progress = 0;
  onAnimation(event: LynxListAnimationEvent): void {
    this.played = event.detail.type;
  }
  onAnimaxError(event: LynxAnimaxErrorEvent): void {
    this.played = `${event.detail.code} ${event.detail.msg}`;
  }
  onUpdate(event: LynxListAnimationUpdateEvent): void {
    this.progress = event.detail.progress;
  }
}
