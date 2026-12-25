import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  LynxCheckbox,
  LynxRadioGroup,
  LynxSegmentedControl,
  type LynxSelectOption,
  LynxSlider,
  LynxStepper,
  LynxToggle,
} from 'ng-lynx/forms';

const THEMES = [
  { id: 'ocean', label: 'Ocean' },
  { id: 'forest', label: 'Forest' },
  { id: 'ember', label: 'Ember' },
] as const;

/**
 * One class on the card changes every control in it. The look is `ng-lynx/forms/theme.css`,
 * which is driven by CSS custom properties, and each theme in app.css sets two or three of them.
 */
@Component({
  selector: 'app-theme',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LYNX_ELEMENTS,
    FormsModule,
    LynxCheckbox,
    LynxToggle,
    LynxRadioGroup,
    LynxSegmentedControl,
    LynxSlider,
    LynxStepper,
  ],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <text class="demo-text">Pick a theme. It changes two or three CSS variables, and every control follows.</text>
      <view class="demo-row themes">
        @for (item of themes; track item.id) {
          <view class="demo-button demo-quiet" [class.theme-on]="item.id === theme()" (tap)="theme.set(item.id)"><text class="demo-button-label">{{ item.label }}</text></view>
        }
      </view>
      <view class="demo-card" [class.theme-forest]="theme() === 'forest'" [class.theme-ember]="theme() === 'ember'">
        <lynx-checkbox class="choice" [(ngModel)]="agreed"><text class="demo-value">I agree to the terms</text></lynx-checkbox>
        <lynx-toggle class="choice" [(ngModel)]="notify"><text class="demo-value">Notifications</text></lynx-toggle>
        <text class="demo-label">Plan</text>
        <lynx-radio-group [options]="plans" [(ngModel)]="plan" />
        <text class="demo-label">Units</text>
        <lynx-segmented-control [options]="units" [(ngModel)]="unit" />
        <text class="demo-label">Volume: {{ volume }}</text>
        <lynx-slider [min]="0" [max]="100" [step]="5" [(ngModel)]="volume" />
        <text class="demo-label">Guests</text>
        <lynx-stepper [min]="1" [max]="9" [(ngModel)]="guests" />
      </view>
    </scroll-view>
  `,
})
export class ThemeScreen {
  protected readonly themes = THEMES;
  protected readonly theme = signal<(typeof THEMES)[number]['id']>('ocean');

  readonly plans: readonly LynxSelectOption[] = [
    { label: 'Free', value: 'free' },
    { label: 'Pro', value: 'pro' },
    { label: 'Team', value: 'team' },
  ];
  readonly units: readonly LynxSelectOption[] = [
    { label: 'Metric', value: 'metric' },
    { label: 'Imperial', value: 'imperial' },
  ];

  agreed = true;
  notify = true;
  plan = 'pro';
  unit = 'metric';
  volume = 60;
  guests = 2;
}
