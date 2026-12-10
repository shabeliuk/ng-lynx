import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LynxModel } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { LynxValueAccessor } from 'ng-lynx/forms';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * A reactive form with validators, a `<textarea>`, and a `[(lynxModel)]` field. The
 * native fields have no `value` attribute, so everything written from code (fill, reset)
 * goes through `setValue`: the flow reads the fields themselves, not only the models.
 */
@Component({
  selector: 'app-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS, LynxModel, LynxValueAccessor, ReactiveFormsModule],
  template: `
    <view class="page">
      <view class="button-row">
        <app-back-button class="button-half"></app-back-button>
        <view class="button button-half" [flatten]="false" (tap)="submit()">
          <text class="button-label">Submit</text>
        </view>
      </view>
      <view class="button-row">
        <view class="button button-half" [flatten]="false" (tap)="fill()">
          <text class="button-label">Fill</text>
        </view>
        <view class="button button-half" [flatten]="false" (tap)="reset()">
          <text class="button-label">Reset</text>
        </view>
      </view>
      <text class="line" [flatten]="false">{{ status() }}</text>
      <!-- Both above both fields: below them, the keyboard covers these on a short screen. -->
      <text class="line" [flatten]="false">Nick is {{ nick() || 'empty' }}</text>
      <text class="line" [flatten]="false">Bio is {{ form.controls.bio.value || 'empty' }}</text>
      <input class="field" [flatten]="false" accessibility-label="Nick field" [(lynxModel)]="nickText" (lynxModelChange)="nick.set($event)" />
      <textarea class="area" [flatten]="false" accessibility-label="Bio field" [formControl]="form.controls.bio"></textarea>
      <input class="field" [flatten]="false" accessibility-label="Name field" [formControl]="form.controls.name" />
      <input class="field" [flatten]="false" accessibility-label="Email field" [formControl]="form.controls.email" />
    </view>
  `,
})
export class FormComponent {
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    bio: new FormControl('', { nonNullable: true }),
  });
  protected readonly status = signal('Not sent');
  protected readonly nick = signal('');
  /** What `[(lynxModel)]` binds: a plain property, as in a template-driven app. */
  protected nickText = '';

  protected submit(): void {
    const { name, email } = this.form.controls;
    const invalid = [name.invalid ? 'name' : '', email.invalid ? 'email' : ''].filter(Boolean);
    this.status.set(invalid.length ? `Fix ${invalid.join(' and ')}` : `Sent for ${name.value}`);
  }

  protected fill(): void {
    this.form.setValue({ name: 'Ada Lovelace', email: 'ada@example.com', bio: 'Wrote notes' });
    this.nickText = 'Countess';
    this.nick.set('Countess');
  }

  protected reset(): void {
    this.form.reset();
    this.nickText = '';
    this.nick.set('');
    this.status.set('Cleared');
  }
}
