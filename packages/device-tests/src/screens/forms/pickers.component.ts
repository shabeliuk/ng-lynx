import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  LynxAutocomplete,
  LynxDatePicker,
  LynxSelect,
  type LynxSelectOption,
  LynxTimePicker,
} from 'ng-lynx/forms';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * The controls that open a dialog. The option texts are chosen so that no two on screen
 * are the same: a flow taps by text.
 */
@Component({
  selector: 'app-pickers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BackButtonComponent,
    FormsModule,
    LYNX_ELEMENTS,
    LynxAutocomplete,
    LynxDatePicker,
    LynxSelect,
    LynxTimePicker,
  ],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">Country {{ country() || 'none' }}</text>
      <text class="line" [flatten]="false">Hobbies {{ hobbies().join('+') || 'none' }}</text>
      <text class="line" [flatten]="false">Born {{ born() || 'never' }}, at {{ at() || 'no time' }}</text>
      <text class="line" [flatten]="false">City {{ city() || 'none' }}</text>
      <lynx-select class="control" placeholder="Pick a country" [options]="countries" [(ngModel)]="country" />
      <lynx-select
        class="control"
        placeholder="Pick hobbies"
        [multiple]="true"
        [options]="hobbyOptions"
        [(ngModel)]="hobbies"
      />
      <lynx-date-picker class="control" [yearRange]="[2001, 2003]" [(ngModel)]="born" />
      <lynx-time-picker class="control" [minuteStep]="15" [(ngModel)]="at" />
      <lynx-autocomplete class="control" placeholder="Find a city" [options]="cities" [(ngModel)]="city" />
    </view>
  `,
})
export class PickersComponent {
  protected readonly countries: LynxSelectOption[] = [
    { label: 'Ukraine', value: 'ua' },
    { label: 'Germany', value: 'de' },
    { label: 'Japan', value: 'jp' },
  ];
  protected readonly hobbyOptions: LynxSelectOption[] = [
    { label: 'Music', value: 'music' },
    { label: 'Sports', value: 'sports' },
    { label: 'Travel', value: 'travel' },
  ];
  protected readonly cities = ['Kyiv', 'Krakow', 'Berlin', 'Boston'];

  protected readonly country = signal('');
  protected readonly hobbies = signal<readonly string[]>([]);
  protected readonly born = signal<string | null>(null);
  protected readonly at = signal<string | null>(null);
  protected readonly city = signal('');
}
