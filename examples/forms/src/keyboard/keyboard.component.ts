import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { LynxGlobalEvents, LynxModel } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * Two-way input binding with `[(lynxModel)]` (or the signal-friendly
 * `[lynxModel]` + `(lynxModelChange)` split). No `@angular/forms` needed.
 *
 * The form sits at the bottom of the screen, where the keyboard opens over it.
 * Lynx's `<input>` doesn't avoid the keyboard on its own, so the form moves up
 * by the height `keyboardstatuschanged` reports, and back when it closes.
 */
@Component({
  selector: 'app-keyboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxModel],
  template: `
    <view class="demo-body keyboard">
      <view class="keyboard-form" [style.transform]="keyboardLift()">
        <text class="demo-heading">{{ greeting() }}</text>
        <text class="demo-text">Tap a field. The form sits where the keyboard opens, and moves up with it.</text>
        <input
          class="field field-name"
          placeholder="Your name"
          [lynxModel]="name()"
          (lynxModelChange)="name.set($event)"
        />
        <input
          class="field field-email"
          placeholder="Email"
          confirm-type="done"
          [lynxModel]="email()"
          (lynxModelChange)="email.set($event)"
          (confirm)="submit()"
        />

        <view class="demo-button submit" [class.demo-off]="!valid()" (tap)="submit()"><text class="demo-button-label">Submit</text></view>
        <text class="demo-status">{{ status() }}</text>
      </view>
    </view>
  `,
})
export class KeyboardScreen {
  private readonly keyboard = inject(LynxGlobalEvents).latest<[status: string, height: number, compatHeight: number]>(
    'keyboardstatuschanged',
  );
  readonly keyboardLift = computed(() => {
    const keyboard = this.keyboard();
    return keyboard?.[0] === 'on' ? `translateY(-${keyboard[1]}px)` : 'translateY(0px)';
  });

  readonly name = signal('');
  readonly email = signal('');

  readonly greeting = computed(() =>
    this.name() ? `Hi, ${this.name()}!` : 'Tell us your name',
  );
  readonly valid = computed(() => this.name().length > 0 && this.email().includes('@'));
  readonly status = signal('');

  submit(): void {
    this.status.set(
      this.valid() ? `Submitted ${this.name()} <${this.email()}>` : 'Fill all fields',
    );
  }
}
