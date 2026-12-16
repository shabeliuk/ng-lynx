/** Where a technique comes from: the families motion.md is organised by. */
export type Family = 'lynx' | 'angular' | 'other' | 'showcase';

export interface Demo {
  /** Route id, also `?screen=<id>` in the bundle URL. */
  id: string;
  family: Family;
  title: string;
  /** One line on what the screen shows. */
  blurb: string;
}

export const FAMILIES: { id: Family; title: string; blurb: string }[] = [
  { id: 'lynx', title: 'Lynx based', blurb: 'lynxjs.org guide examples, animate(), main-thread motion' },
  { id: 'angular', title: 'Angular based', blurb: 'angular.dev CSS animations, animate.enter / leave' },
  { id: 'other', title: 'Other', blurb: 'SVG, springs, FLIP, particles, sprites, parallax' },
  { id: 'showcase', title: 'Showcase', blurb: 'Several techniques combined: clips and interactions' },
];

export const DEMOS: Demo[] = [
  // Lynx based — lynx-family/lynx-examples/examples/animation and friends.
  { id: 'l-transition', family: 'lynx', title: 'CSS transitions', blurb: 'transform, color, opacity, layout, border, CSS variables' },
  { id: 'l-accordion', family: 'lynx', title: 'Accordion', blurb: 'max-height + rotate + background transitions' },
  { id: 'l-keyframes', family: 'lynx', title: '@keyframes', blurb: 'every animatable group, filter, transform-origin' },
  { id: 'l-rotate-border', family: 'lynx', title: 'Rotating border', blurb: 'gradient quadrants spinning behind a panel' },
  { id: 'l-spring-kf', family: 'lynx', title: 'Keyframe spring', blurb: 'a spring sampled into 60 keyframes' },
  { id: 'l-timing', family: 'lynx', title: 'Timing matrix', blurb: 'easing, steps(), direction, fill-mode, delay, play-state' },
  { id: 'l-events', family: 'lynx', title: 'Animation events', blurb: 'animationstart/iteration/end/cancel, transition*' },
  { id: 'l-animate', family: 'lynx', title: 'animate() API', blurb: 'from the Background and the Main Thread, play/pause/cancel' },
  { id: 'l-enter-leave', family: 'lynx', title: 'lynxEnter / lynxLeave', blurb: 'ng-lynx enter and leave from CSS classes' },
  { id: 'l-mt-tween', family: 'lynx', title: 'Main-thread tweens', blurb: 'lynxAnimate, lynxTween, drag and settle' },
  { id: 'l-motion', family: 'lynx', title: '@lynx-js/motion', blurb: "Lynx's Motion port, driven from ng-lynx" },
  { id: 'l-animax', family: 'lynx', title: '<animax-view>', blurb: 'Lottie playback in the engine' },

  // Angular based — angular.dev/guide/animations.
  { id: 'a-open-close', family: 'angular', title: 'Open / close', blurb: 'class binding + transition, reusable keyframes' },
  { id: 'a-auto-height', family: 'angular', title: 'Auto height', blurb: 'grid-template-rows 0fr → 1fr, and what works instead' },
  { id: 'a-enter-leave', family: 'angular', title: 'animate.enter / leave', blurb: 'as written vs lynxEnter / lynxLeave' },
  { id: 'a-incdec', family: 'angular', title: 'Increment / decrement', blurb: 'class + animationend' },
  { id: 'a-stagger', family: 'angular', title: 'Stagger & parallel', blurb: '--index delays, parallel animations, disabling' },
  { id: 'a-reorder', family: 'angular', title: 'Reorder list', blurb: '@for track + leave, and a FLIP move' },
  { id: 'a-programmatic', family: 'angular', title: 'Programmatic control', blurb: 'getAnimations() vs animate() handles' },
  { id: 'a-route', family: 'angular', title: 'Route transitions', blurb: 'View Transitions vs enter/leave pages' },

  // Other — SVG and modern motion design.
  { id: 'o-svg-smil', family: 'other', title: 'SVG SMIL', blurb: '<animate>, <animateTransform>, <animateMotion>, <set>' },
  { id: 'o-svg-layers', family: 'other', title: 'Layered SVG', blurb: 'SVG parts as views, animated with CSS' },
  { id: 'o-svg-procedural', family: 'other', title: 'Procedural SVG', blurb: 'line drawing, morphing, progress ring' },
  { id: 'o-spring', family: 'other', title: 'Spring physics', blurb: 'drag and release into a spring' },
  { id: 'o-flip', family: 'other', title: 'FLIP', blurb: 'shuffle a grid, animate the moves' },
  { id: 'o-particles', family: 'other', title: 'Particles', blurb: 'confetti and fireworks' },
  { id: 'o-sprite', family: 'other', title: 'Sprites & text', blurb: 'steps(), typewriter, counters, letter waves' },
  { id: 'o-parallax', family: 'other', title: 'Parallax', blurb: 'scroll-linked layers on the Main Thread' },
  { id: 'o-swipe', family: 'other', title: 'Swipe cards', blurb: 'gesture, rotate, fling, spring back' },
  { id: 'o-loaders', family: 'other', title: 'Loaders', blurb: 'pure-CSS spinners and skeletons' },

  // Showcase — combined techniques.
  { id: 's-cartoon', family: 'showcase', title: 'Cartoon clip', blurb: 'a 20-second scene with a timeline' },
  { id: 's-onboarding', family: 'showcase', title: 'Onboarding', blurb: 'swipe pages with parallax illustrations' },
  { id: 's-product', family: 'showcase', title: 'Product card', blurb: 'like burst, add to cart, counters' },
];

export function demoById(id: string): Demo | undefined {
  return DEMOS.find((demo) => demo.id === id);
}
