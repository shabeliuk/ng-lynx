import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  LynxCheckbox,
  LynxRadioGroup,
  LynxSegmentedControl,
  type LynxSelectOption,
  LynxStepper,
  LynxToggle,
} from 'ng-lynx/forms';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * The controls that show every choice at once. Two are `[(ngModel)]` and three are
 * `[formControl]`. The buttons write from code (`writeValue`) and disable them
 * (`setDisabledState`).
 */
@Component({
  selector: 'app-controls',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BackButtonComponent,
    FormsModule,
    LYNX_ELEMENTS,
    LynxCheckbox,
    LynxRadioGroup,
    LynxSegmentedControl,
    LynxStepper,
    LynxToggle,
    ReactiveFormsModule,
  ],
  template: `
    <view class="page">
      <view class="button-row">
        <app-back-button class="button-third"></app-back-button>
        <view class="button button-third" [flatten]="false" (tap)="fill()">
          <text class="button-label">Fill</text>
        </view>
        <view class="button button-third" [flatten]="false" (tap)="lock()">
          <text class="button-label">{{ locked() ? 'Unlock' : 'Lock' }}</text>
        </view>
      </view>
      <text class="line" [flatten]="false">Agreed {{ agreed() }}, news {{ news() }}</text>
      <text class="line" [flatten]="false">Contact {{ contact.value }}, unit {{ unit.value }}, guests {{ guests.value }}</text>
      <view class="control-row">
        <lynx-checkbox class="control-half" [disabled]="locked()" [(ngModel)]="agreed">
          <text class="control-label" [flatten]="false">Terms</text>
        </lynx-checkbox>
        <lynx-toggle class="control-half" [disabled]="locked()" [(ngModel)]="news">
          <text class="control-label" [flatten]="false">Newsletter</text>
        </lynx-toggle>
      </view>
      <lynx-radio-group class="control" [options]="contacts" [formControl]="contact" />
      <lynx-segmented-control class="control" [options]="units" [formControl]="unit" />
      <lynx-stepper class="control" [min]="1" [max]="3" [formControl]="guests" />
    </view>
  `,
})
export class ControlsComponent {
  protected readonly contacts: LynxSelectOption[] = [
    { label: 'By email', value: 'email' },
    { label: 'By phone', value: 'phone' },
  ];
  protected readonly units: LynxSelectOption[] = [
    { label: 'Kilometers', value: 'km' },
    { label: 'Miles', value: 'mi' },
  ];

  protected readonly agreed = signal(false);
  protected readonly news = signal(false);
  protected readonly locked = signal(false);
  protected readonly contact = new FormControl('email', { nonNullable: true });
  protected readonly unit = new FormControl('km', { nonNullable: true });
  protected readonly guests = new FormControl(1, { nonNullable: true });

  protected fill(): void {
    this.agreed.set(true);
    this.news.set(true);
    this.contact.setValue('phone');
    this.unit.setValue('mi');
    this.guests.setValue(2);
  }

  protected lock(): void {
    this.locked.update((locked) => !locked);
    for (const control of [this.contact, this.unit, this.guests]) {
      if (this.locked()) control.disable();
      else control.enable();
    }
  }
}
