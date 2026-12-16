import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { demoById } from './catalog.js';
import { OtherSvgSmilDemo } from './other/svg-smil.component.js';
import { OtherSvgLayersDemo } from './other/svg-layers.component.js';
import { OtherSvgProceduralDemo } from './other/svg-procedural.component.js';
import { OtherSpringDemo } from './other/spring.component.js';
import { OtherFlipDemo } from './other/flip.component.js';
import { OtherParticlesDemo } from './other/particles.component.js';
import { OtherSpriteDemo } from './other/sprite.component.js';
import { OtherParallaxDemo } from './other/parallax.component.js';
import { OtherSwipeDemo } from './other/swipe.component.js';
import { OtherLoadersDemo } from './other/loaders.component.js';
import { ShowcaseCartoonDemo } from './showcase/cartoon.component.js';
import { ShowcaseOnboardingDemo } from './showcase/onboarding.component.js';
import { ShowcaseProductDemo } from './showcase/product.component.js';
import { DemoPage } from './shared/demo-page.component.js';
import { AngularOpenCloseDemo } from './angular/open-close.component.js';
import { AngularAutoHeightDemo } from './angular/auto-height.component.js';
import { AngularEnterLeaveDemo } from './angular/enter-leave.component.js';
import { AngularIncDecDemo } from './angular/incdec.component.js';
import { AngularStaggerDemo } from './angular/stagger.component.js';
import { AngularReorderDemo } from './angular/reorder.component.js';
import { AngularProgrammaticDemo } from './angular/programmatic.component.js';
import { AngularRouteDemo } from './angular/route.component.js';
import { LynxAccordionDemo } from './lynx/accordion.component.js';
import { LynxAnimateDemo } from './lynx/animate.component.js';
import { LynxEnterLeaveDemo } from './lynx/enter-leave.component.js';
import { LynxEventsDemo } from './lynx/events.component.js';
import { LynxKeyframesDemo } from './lynx/keyframes.component.js';
import { LynxMtTweenDemo } from './lynx/mt-tween.component.js';
import { LynxMotionLibDemo } from './lynx/motion-lib.component.js';
import { LynxAnimaxDemo } from './lynx/animax.component.js';
import { LynxRotateBorderDemo } from './lynx/rotate-border.component.js';
import { LynxSpringKeyframesDemo } from './lynx/spring-kf.component.js';
import { LynxTimingDemo } from './lynx/timing.component.js';
import { LynxTransitionDemo } from './lynx/transition.component.js';

/** Picks the demo component for an id. */
@Component({
  selector: 'demo-host',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage,
    LynxTransitionDemo,
    LynxAccordionDemo,
    LynxKeyframesDemo,
    LynxRotateBorderDemo,
    LynxSpringKeyframesDemo,
    LynxTimingDemo,
    LynxEventsDemo,
    LynxAnimateDemo,
    LynxEnterLeaveDemo,
    LynxMtTweenDemo,
    LynxMotionLibDemo,
    LynxAnimaxDemo,
    AngularOpenCloseDemo,
    AngularAutoHeightDemo,
    AngularEnterLeaveDemo,
    AngularIncDecDemo,
    AngularStaggerDemo,
    AngularReorderDemo,
    AngularProgrammaticDemo,
    AngularRouteDemo,
    OtherSvgSmilDemo,
    OtherSvgLayersDemo,
    OtherSvgProceduralDemo,
    OtherSpringDemo,
    OtherFlipDemo,
    OtherParticlesDemo,
    OtherSpriteDemo,
    OtherParallaxDemo,
    OtherSwipeDemo,
    OtherLoadersDemo,
    ShowcaseCartoonDemo,
    ShowcaseOnboardingDemo,
    ShowcaseProductDemo,
  ],
  template: `
    @switch (id()) {
      @case ('l-transition') { <l-transition /> }
      @case ('l-accordion') { <l-accordion /> }
      @case ('l-keyframes') { <l-keyframes /> }
      @case ('l-rotate-border') { <l-rotate-border /> }
      @case ('l-spring-kf') { <l-spring-kf /> }
      @case ('l-timing') { <l-timing /> }
      @case ('l-events') { <l-events /> }
      @case ('l-animate') { <l-animate /> }
      @case ('l-enter-leave') { <l-enter-leave /> }
      @case ('l-mt-tween') { <l-mt-tween /> }
      @case ('l-motion') { <l-motion /> }
      @case ('l-animax') { <l-animax /> }
      @case ('a-open-close') { <a-open-close /> }
      @case ('a-auto-height') { <a-auto-height /> }
      @case ('a-enter-leave') { <a-enter-leave /> }
      @case ('a-incdec') { <a-incdec /> }
      @case ('a-stagger') { <a-stagger /> }
      @case ('a-reorder') { <a-reorder /> }
      @case ('a-programmatic') { <a-programmatic /> }
      @case ('a-route') { <a-route /> }
      @case ('o-svg-smil') { <o-svg-smil /> }
      @case ('o-svg-layers') { <o-svg-layers /> }
      @case ('o-svg-procedural') { <o-svg-procedural /> }
      @case ('o-spring') { <o-spring /> }
      @case ('o-flip') { <o-flip /> }
      @case ('o-particles') { <o-particles /> }
      @case ('o-sprite') { <o-sprite /> }
      @case ('o-parallax') { <o-parallax /> }
      @case ('o-swipe') { <o-swipe /> }
      @case ('o-loaders') { <o-loaders /> }
      @case ('s-cartoon') { <s-cartoon /> }
      @case ('s-onboarding') { <s-onboarding /> }
      @case ('s-product') { <s-product /> }
      @default {
        <demo-page [title]="demo()?.title ?? id()" family="">
          <text class="case-note">Not built yet.</text>
        </demo-page>
      }
    }
  `,
})
export class DemoHost {
  readonly id = input.required<string>();
  protected readonly demo = computed(() => demoById(this.id()));
}
