import {
  ChangeDetectionStrategy,
  Component,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  LynxAutocomplete,
  LynxCheckbox,
  LynxDatePicker,
  LynxRadioGroup,
  LynxSegmentedControl,
  LynxSelect,
  type LynxSelectOption,
  LynxSlider,
  LynxStepper,
  LynxTimePicker,
  LynxToggle,
  LynxValueAccessor,
} from 'ng-lynx/forms';

/**
 * `@angular/forms` on native inputs, through `ng-lynx/forms`: a reactive `FormGroup` with
 * validators, `[(ngModel)]`, and the ten controls Lynx has no element for. The Keyboard tab
 * uses `[(lynxModel)]` instead, which needs no `@angular/forms`. See docs/guide/forms.md.
 */
@Component({
  selector: 'app-sign-up',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LYNX_ELEMENTS,
    FormsModule,
    ReactiveFormsModule,
    LynxValueAccessor,
    LynxSelect,
    LynxDatePicker,
    LynxTimePicker,
    LynxAutocomplete,
    LynxCheckbox,
    LynxRadioGroup,
    LynxToggle,
    LynxSlider,
    LynxStepper,
    LynxSegmentedControl,
  ],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card">
        <text class="demo-heading">About you</text>
        <!-- Reactive: a FormControl with validators, and its errors once the field was touched. -->
        <input
          class="field"
          [class.field-focused]="focusedField() === 'name'"
          placeholder="Name"
          [formControl]="name"
          (focus)="focusedField.set('name')"
          (blur)="focusedField.set(null)"
        />
        @if (showError(name)) {
          <text class="error">Name is required</text>
        }
        <input
          class="field"
          [class.field-focused]="focusedField() === 'email'"
          placeholder="Email"
          [formControl]="email"
          (focus)="focusedField.set('email')"
          (blur)="focusedField.set(null)"
        />
        @if (showError(email)) {
          <text class="error">Enter a valid email</text>
        }
        <!-- Template-driven: [(ngModel)] on a signal. -->
        <input
          class="field"
          [class.field-focused]="focusedField() === 'nickname'"
          placeholder="Nickname (optional)"
          [(ngModel)]="nickname"
          (focus)="focusedField.set('nickname')"
          (blur)="focusedField.set(null)"
        />
        @if (nickname()) {
          <text class="demo-text">Hey {{ nickname() }}!</text>
        }
      </view>

      <!-- Every control below is a ControlValueAccessor, so [formControl] works on it too. -->
      <view class="demo-card">
        <text class="demo-heading">Pick from a list</text>
        <text class="demo-label">Country</text>
        <lynx-select [options]="countryOptions" [(ngModel)]="country" />
        <!-- With the brackets: a bare "multiple" passes the string '', which is falsy. -->
        <text class="demo-label">Interests</text>
        <lynx-select [multiple]="true" [options]="interestOptions" [(ngModel)]="interests" />
        <text class="demo-label">Birth date</text>
        <lynx-date-picker [yearRange]="[1970, 2015]" [(ngModel)]="birthDate" />
        <text class="demo-label">Best time to call</text>
        <lynx-time-picker [(ngModel)]="contactTime" />
        <text class="demo-label">City</text>
        <lynx-autocomplete placeholder="Search city…" [options]="cityOptions" [(ngModel)]="city" />
      </view>

      <view class="demo-card">
        <text class="demo-heading">Set your preferences</text>
        <text class="demo-label">Contact me by</text>
        <lynx-radio-group [options]="contactOptions" [(ngModel)]="contactMethod" />
        <text class="demo-label">Distances in</text>
        <lynx-segmented-control [options]="unitOptions" [(ngModel)]="unit" />
        <text class="demo-label">Volume: {{ volume }}</text>
        <lynx-slider [min]="0" [max]="100" [step]="5" [(ngModel)]="volume" />
        <text class="demo-label">Guests</text>
        <lynx-stepper [min]="1" [max]="8" [(ngModel)]="guests" />
        <lynx-toggle class="choice" [(ngModel)]="subscribed">
          <text class="demo-value">Subscribe to the newsletter</text>
        </lynx-toggle>
        <lynx-checkbox class="choice" [(ngModel)]="agreed">
          <text class="demo-value">I agree to the terms</text>
        </lynx-checkbox>
      </view>

      <view class="demo-button" [class.demo-off]="form.invalid" (tap)="submit()"><text class="demo-button-label">Submit</text></view>
      <!-- Values from code: setValue() and reset() on the form, plain assignments for the rest. -->
      <view class="demo-row">
        <view class="demo-button demo-quiet" (tap)="fillExample()"><text class="demo-button-label">Fill example</text></view>
        <view class="demo-button demo-quiet" (tap)="resetForm()"><text class="demo-button-label">Reset</text></view>
      </view>
      <text class="demo-status">{{ status() }}</text>
      <text class="demo-text last">Name is {{ stateOf(name) }}. Email is {{ stateOf(email) }}. Resets: {{ resets() }}.</text>
    </scroll-view>
  `,
})
export class SignUpScreen {
  readonly name = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  readonly form = new FormGroup({ name: this.name, email: this.email });

  readonly nickname = signal('');
  readonly status = signal('Nothing sent yet');
  readonly resets = signal(0);

  /**
   * Which of the three plain `<input>`s currently has focus, or `null`.
   *
   * Lynx's CSS engine has no confirmed `:focus` pseudo-class support (and
   * this codebase already learned, from the toggle/checkbox/radio/etc state
   * classes, not to lean on pseudo-class-style CSS the native engine may not
   * re-evaluate). `<input>`/`<textarea>` do fire real `(focus)`/`(blur)`
   * events (`LynxTextFieldBase` in runtime/src/elements.ts), so this mirrors
   * that same event-driven state-class pattern instead.
   */
  readonly focusedField = signal<string | null>(null);

  readonly countryOptions: LynxSelectOption[] = [
    { label: 'Ukraine', value: 'ua' },
    { label: 'United States', value: 'us' },
    { label: 'Germany', value: 'de' },
    { label: 'Japan', value: 'jp' },
  ];
  country = '';

  readonly interestOptions: LynxSelectOption[] = [
    { label: 'Music', value: 'music' },
    { label: 'Sports', value: 'sports' },
    { label: 'Reading', value: 'reading' },
    { label: 'Travel', value: 'travel' },
  ];
  interests: string[] = [];

  birthDate: string | null = null;
  contactTime: string | null = null;

  readonly cityOptions = ['Kyiv', 'Kyoto', 'Krakow', 'Berlin', 'Boston', 'Bordeaux'];
  city = '';

  readonly contactOptions: LynxSelectOption[] = [
    { label: 'Email', value: 'email' },
    { label: 'Phone', value: 'phone' },
    { label: 'SMS', value: 'sms' },
  ];
  contactMethod = '';

  readonly unitOptions: LynxSelectOption[] = [
    { label: 'Kilometers', value: 'km' },
    { label: 'Miles', value: 'mi' },
  ];
  unit = 'km';

  volume = 50;
  guests = 2;

  subscribed = false;
  agreed = false;

  /** Show a field's error only once the user has interacted with it. */
  showError(control: FormControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  /** "dirty, touched" or "pristine, untouched", for the line under the buttons. */
  stateOf(control: FormControl): string {
    return `${control.dirty ? 'dirty' : 'pristine'}, ${control.touched ? 'touched' : 'untouched'}`;
  }

  /** Every field gets a value from code, not from typing. */
  fillExample(): void {
    this.form.setValue({ name: 'Ada Lovelace', email: 'ada@example.com' });
    this.nickname.set('Ada');
    this.country = 'ua';
    this.interests = ['music', 'travel'];
    this.birthDate = '1990-12-10';
    this.contactTime = '09:30';
    this.city = 'Kyiv';
    this.contactMethod = 'email';
    this.unit = 'mi';
    this.volume = 80;
    this.guests = 4;
    this.subscribed = true;
    this.agreed = true;
    this.status.set('Filled from code');
  }

  /** form.reset() for the reactive fields, and the defaults for the rest. */
  resetForm(): void {
    this.form.reset();
    this.nickname.set('');
    this.country = '';
    this.interests = [];
    this.birthDate = null;
    this.contactTime = null;
    this.city = '';
    this.contactMethod = '';
    this.unit = 'km';
    this.volume = 50;
    this.guests = 2;
    this.subscribed = false;
    this.agreed = false;
    this.resets.update((n) => n + 1);
    this.status.set('Back to the defaults');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.status.set('Please fix the errors above');
      return;
    }
    this.status.set(`Welcome, ${this.name.value} <${this.email.value}>`);
  }
}
