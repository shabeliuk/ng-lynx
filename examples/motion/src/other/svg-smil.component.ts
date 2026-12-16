import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

const svg = (body: string, view = '0 0 300 120') =>
  `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#0e1430"/>${body}</svg>`;

/**
 * SMIL, the animation elements inside an SVG (w3schools "SVG Animation", MDN's
 * SMIL guide). Lynx draws an `<svg>` as one native picture from its `content`,
 * so whether these move is up to its SVG renderer. On iOS and Android none of
 * them move: each sample draws its first frame and stays there.
 */
@Component({
  selector: 'o-svg-smil',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="SVG SMIL" family="Other">
      @for (sample of samples; track sample.title) {
        <demo-case [title]="sample.title" [note]="sample.note" status="no">
          <svg class="svg-wide" [content]="sample.svg"></svg>
        </demo-case>
      }
    </demo-page>
  `,
})
export class OtherSvgSmilDemo {
  protected readonly samples = [
    {
      title: '<set> at 3s',
      note: 'r goes from 25 to 50 at begin="3s" (w3schools).',
      svg: svg('<circle cx="60" cy="60" r="25" fill="red"><set attributeName="r" to="50" begin="3s"/></circle>'),
    },
    {
      title: '<animate> cx, repeatCount indefinite',
      note: 'from 50 to 250 over 4s.',
      svg: svg('<circle cx="50" cy="60" r="20" fill="red"><animate attributeName="cx" from="50" to="250" dur="4s" repeatCount="indefinite"/></circle>'),
    },
    {
      title: '<animate> fill="freeze"',
      note: 'One run; it should stay at the end.',
      svg: svg('<circle cx="50" cy="60" r="20" fill="orange"><animate attributeName="cx" from="50" to="250" dur="4s" fill="freeze"/></circle>'),
    },
    {
      title: '<animateTransform type="rotate">',
      note: 'from="0 150 60" to="360 150 60", 4s.',
      svg: svg('<rect x="120" y="30" width="60" height="60" fill="#4cc9f0"><animateTransform attributeName="transform" type="rotate" from="0 150 60" to="360 150 60" dur="4s" repeatCount="indefinite"/></rect>'),
    },
    {
      title: '<animateMotion> along a path, rotate="auto"',
      note: 'path M0,0 q60,100 100,0 q60,-20 100,0 (w3schools).',
      svg: svg('<path d="M20,40 q60,100 100,0 q60,-20 100,0" fill="none" stroke="#555"/><rect x="-10" y="-6" width="20" height="12" fill="#f9c74f"><animateMotion path="M20,40 q60,100 100,0 q60,-20 100,0" dur="4s" repeatCount="indefinite" rotate="auto"/></rect>'),
    },
    {
      title: '<animate> values + keyTimes + keySplines',
      note: 'MDN rx values="0;5;0" scaled up, with an eased spline.',
      svg: svg('<rect x="100" y="10" width="100" height="100" fill="#90be6d"><animate attributeName="rx" values="0;50;0" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1" dur="3s" repeatCount="indefinite"/></rect>'),
    },
    {
      title: 'stroke-dashoffset by SMIL (line drawing)',
      note: 'The CSS-Tricks line drawing, with <animate> instead of CSS.',
      svg: svg('<path d="M20,90 C60,10 120,10 150,60 S240,110 280,30" fill="none" stroke="#f72585" stroke-width="5" stroke-dasharray="400" stroke-dashoffset="400"><animate attributeName="stroke-dashoffset" from="400" to="0" dur="3s" repeatCount="indefinite"/></path>'),
    },
    {
      title: 'fill colour by SMIL',
      note: 'values="#ef476f;#ffd166;#06d6a0;#ef476f".',
      svg: svg('<circle cx="150" cy="60" r="40" fill="#ef476f"><animate attributeName="fill" values="#ef476f;#ffd166;#06d6a0;#ef476f" dur="3s" repeatCount="indefinite"/></circle>'),
    },
  ];
}
