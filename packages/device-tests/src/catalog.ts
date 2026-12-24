// Every screen of the test app, by area. The routes and the home menu are built from this
// list, so a screen is added here and nowhere else. `flows` names the files in flows/ that
// drive it: `npm run check:coverage` fails on a flow no screen claims, and on a claim with
// no file.
import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';

import { AnimateComponent } from './screens/angular/animate.component.js';
import { DeferComponent } from './screens/angular/defer.component.js';
import { EventsComponent } from './screens/angular/events.component.js';
import { NestedComponent, nestedRoutes } from './screens/angular/nested.component.js';
import { ProjectionComponent } from './screens/angular/projection.component.js';
import { AttributesComponent } from './screens/elements/attributes.component.js';
import { CoordinatorComponent } from './screens/elements/coordinator.component.js';
import { DrawingComponent } from './screens/elements/drawing.component.js';
import { OverlayComponent } from './screens/elements/overlay.component.js';
import { PagerComponent } from './screens/elements/pager.component.js';
import { VideoComponent } from './screens/elements/video.component.js';
import { ControlsComponent } from './screens/forms/controls.component.js';
import { FormComponent } from './screens/forms/form.component.js';
import { InputComponent } from './screens/forms/input.component.js';
import { PickersComponent } from './screens/forms/pickers.component.js';
import { LazyListComponent } from './screens/lists/lazy-list.component.js';
import { ListComponent } from './screens/lists/list.component.js';
import { VirtualComponent } from './screens/lists/virtual.component.js';
import { WaterfallComponent } from './screens/lists/waterfall.component.js';
import { BundleComponent } from './screens/platform/bundle.component.js';
import { NetworkComponent } from './screens/platform/network.component.js';
import { PerformanceComponent } from './screens/platform/performance.component.js';
import { SelfcheckComponent } from './screens/platform/selfcheck.component.js';
import { PlatformComponent } from './screens/platform/platform.component.js';
import { UserComponent } from './screens/routing/user.component.js';
import { ChurnComponent } from './screens/stability/churn.component.js';
import { MemoryComponent } from './screens/stability/memory.component.js';
import { TimingComponent } from './screens/stability/timing.component.js';
import { CssComponent } from './screens/styling/css.component.js';
import { TransitionComponent } from './screens/styling/transition.component.js';
import { GestureLabComponent } from './screens/worklets/gesture-lab.component.js';
import { GestureComponent } from './screens/worklets/gesture.component.js';
import { MainThreadComponent } from './screens/worklets/main-thread.component.js';

export interface Screen {
  /** The route, without a leading slash. */
  path: string;
  /** The URL the home button opens, when the route has a parameter. */
  link?: string;
  /** The home button's text. The flows tap it. */
  label: string;
  component?: Type<unknown>;
  /** Routes below this one, for a screen that has a router outlet. */
  children?: Routes;
  loadComponent?: () => Promise<Type<unknown>>;
  /** Names of the flows in flows/ that drive this screen. */
  flows: string[];
}

export interface Area {
  title: string;
  screens: Screen[];
}

/** Flows with no screen of their own: they use the home screen, or another bundle. */
export const OTHER_FLOWS = {
  home: ['counter', 'host-data', 'page-exit'],
  'assets bundle': ['assets'],
  // Small apps of their own, built by lynx.config.variants.ts (variants.mjs).
  variants: [
    'variant-options',
    'variant-i18n',
    'variant-styling',
    'variant-first-screen',
    'variant-worklet-runtime',
    'variant-genui-a2ui',
    'variant-genui-more',
    'variant-genui-openui',
    'variant-genui-parts',
  ],
  // The apps in examples/, each opened and tapped once: built by examples.mjs, flows from examples-flow.mjs.
  examples: [
    'example-accessibility',
    'example-biometrics',
    'example-control-theme',
    'example-dynamic-component',
    'example-gallery',
    'example-genui',
    'example-hello-world',
    'example-hot-swap',
    'example-i18n',
    'example-list',
    'example-lynx-forms',
    'example-media',
    'example-motion',
    'example-ng-forms',
    'example-primitives',
    'example-product-detail',
    'example-projection',
    'example-responsive',
    'example-router',
    'example-secure-storage',
    'example-styling',
    'example-tailwind',
    'example-threejs-rpg-skeleton',
    'example-threejs-water',
    'example-ui-gallery',
    'example-virtual-list',
    'example-wasm-life',
    'example-worklet',
  ],
};

export const CATALOG: Area[] = [
  {
    title: 'Routing',
    screens: [
      {
        path: 'lazy',
        label: 'Open lazy page',
        // The chunk name keeps this on the path `lynx.requireModuleAsync` loads from.
        // See docs/guide/routing.md.
        loadComponent: () =>
          import(/* webpackChunkName: "lazy-route" */ './screens/routing/lazy.component.js').then(
            (m) => m.LazyComponent,
          ),
        flows: ['lazy-route'],
      },
      { path: 'users/:id', link: '/users/7', label: 'Open user 7', component: UserComponent, flows: ['route-param'] },
    ],
  },
  {
    title: 'Angular',
    screens: [
      { path: 'nested', label: 'Open nested', component: NestedComponent, children: nestedRoutes, flows: ['nested'] },
      { path: 'defer', label: 'Open defer', component: DeferComponent, flows: ['defer'] },
      { path: 'projection', label: 'Open projection', component: ProjectionComponent, flows: ['projection'] },
      { path: 'events', label: 'Open events', component: EventsComponent, flows: ['events'] },
      { path: 'animate', label: 'Open animate', component: AnimateComponent, flows: ['animate'] },
    ],
  },
  {
    title: 'Lists',
    screens: [
      { path: 'list', label: 'Open list', component: ListComponent, flows: ['list'] },
      { path: 'lazy-list', label: 'Open lazy list', component: LazyListComponent, flows: ['lazy-list'] },
      { path: 'virtual', label: 'Open virtual', component: VirtualComponent, flows: ['virtual'] },
      { path: 'waterfall', label: 'Open waterfall', component: WaterfallComponent, flows: ['waterfall'] },
    ],
  },
  {
    title: 'Forms',
    screens: [
      { path: 'input', label: 'Open input', component: InputComponent, flows: ['input'] },
      { path: 'controls', label: 'Open controls', component: ControlsComponent, flows: ['controls'] },
      { path: 'pickers', label: 'Open pickers', component: PickersComponent, flows: ['pickers'] },
      { path: 'form', label: 'Open form', component: FormComponent, flows: ['form'] },
    ],
  },
  {
    title: 'Worklets and gestures',
    screens: [
      { path: 'main-thread', label: 'Open main thread', component: MainThreadComponent, flows: ['main-thread'] },
      { path: 'gesture', label: 'Open gesture', component: GestureComponent, flows: ['gesture'] },
      { path: 'gesture-lab', label: 'Open gesture lab', component: GestureLabComponent, flows: ['gesture-lab'] },
    ],
  },
  {
    title: 'Elements',
    screens: [
      { path: 'attributes', label: 'Open attributes', component: AttributesComponent, flows: ['attributes'] },
      { path: 'overlay', label: 'Open overlay', component: OverlayComponent, flows: ['overlay'] },
      { path: 'drawing', label: 'Open drawing', component: DrawingComponent, flows: ['drawing'] },
      { path: 'video', label: 'Open video', component: VideoComponent, flows: ['video'] },
      { path: 'pager', label: 'Open pager', component: PagerComponent, flows: ['pager'] },
      { path: 'coordinator', label: 'Open coordinator', component: CoordinatorComponent, flows: ['coordinator'] },
    ],
  },
  {
    title: 'Styling and animation',
    screens: [
      { path: 'css', label: 'Open css', component: CssComponent, flows: ['css'] },
      { path: 'transition', label: 'Open transition', component: TransitionComponent, flows: ['transition'] },
    ],
  },
  {
    title: 'Platform',
    screens: [
      { path: 'platform', label: 'Open platform', component: PlatformComponent, flows: ['platform', 'lifecycle'] },
      { path: 'selfcheck', label: 'Open selfcheck', component: SelfcheckComponent, flows: ['selfcheck'] },
      { path: 'performance', label: 'Open performance', component: PerformanceComponent, flows: ['performance'] },
      { path: 'network', label: 'Open network', component: NetworkComponent, flows: ['network'] },
      { path: 'bundle', label: 'Open bundle', component: BundleComponent, flows: ['bundle', 'bundle-query'] },
    ],
  },
  {
    title: 'Stability',
    screens: [
      { path: 'timing', label: 'Open timing', component: TimingComponent, flows: ['timing'] },
      { path: 'memory', label: 'Open memory', component: MemoryComponent, flows: ['memory'] },
      { path: 'churn', label: 'Open churn', component: ChurnComponent, flows: ['churn'] },
    ],
  },
];
