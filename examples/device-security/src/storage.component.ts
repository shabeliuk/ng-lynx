import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { LynxSecureStorage, SecureStorageError } from 'ng-lynx-secure-storage';

/**
 * A note that is only encrypted, and a token that also needs a face or finger to read. Close the app
 * and open it again: both are still there. Lynx Explorer and the web preview have no native module,
 * so there everything answers "unavailable".
 */
@Component({
  selector: 'app-storage',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card">
        <text class="demo-heading">On this phone</text>
        <text class="demo-value">Stored: {{ stored() }}</text>
        @if (stored() === 'unavailable') {
          <text class="demo-text">This host app has no secure storage module. Lynx Explorer and the browser have none: the README says how to run this on a phone.</text>
        }
      </view>

      <view class="demo-button" (tap)="saveNote()"><text class="demo-button-label">Save the note</text></view>
      <view class="demo-button demo-quiet" (tap)="readNote()"><text class="demo-button-label">Read the note</text></view>
      <view class="demo-button demo-quiet" (tap)="saveToken()"><text class="demo-button-label">Save the token behind biometrics</text></view>
      <view class="demo-button demo-quiet" (tap)="readToken()"><text class="demo-button-label">Read the token</text></view>
      <view class="demo-button demo-quiet" (tap)="readTokenTwice()"><text class="demo-button-label">Read the token twice at once</text></view>
      <view class="demo-button demo-quiet" (tap)="removeToken()"><text class="demo-button-label">Remove the token</text></view>
      <view class="demo-button demo-quiet" (tap)="clear()"><text class="demo-button-label">Remove everything</text></view>

      <text class="demo-status">Result: {{ result() }}</text>
      <text class="demo-text">{{ detail() }}</text>
    </scroll-view>
  `,
})
export class StorageScreen {
  private readonly storage = inject(LynxSecureStorage);

  readonly stored = signal('…');
  readonly result = signal('nothing asked yet');
  readonly detail = signal('');

  constructor() {
    void this.refresh();
  }

  saveNote(): Promise<void> {
    return this.show(async () => {
      await this.storage.setItem('note', { text: 'Buy milk ✓' });
      return 'note saved';
    });
  }

  readNote(): Promise<void> {
    return this.show(async () => (await this.storage.getItem<{ text: string }>('note'))?.text ?? 'no note');
  }

  saveToken(): Promise<void> {
    return this.show(async () => {
      await this.storage.setItem('token', 'abc-123', { requireBiometrics: true });
      return 'token saved';
    });
  }

  readToken(): Promise<void> {
    return this.show(() => this.token());
  }

  /** The second prompt is refused while the first is open. */
  readTokenTwice(): Promise<void> {
    return this.show(async () => {
      const first = this.token();
      const second = await this.token().catch((error: SecureStorageError) => error.code);
      return `first ${await first}, second ${second}`;
    });
  }

  removeToken(): Promise<void> {
    return this.show(async () => {
      await this.storage.removeItem('token');
      return 'token removed';
    });
  }

  clear(): Promise<void> {
    return this.show(async () => {
      await this.storage.clear();
      return 'all removed';
    });
  }

  private async token(): Promise<string> {
    return (await this.storage.getItem<string>('token', { reason: 'Show the token' })) ?? 'no token';
  }

  private async show(action: () => Promise<string>): Promise<void> {
    this.result.set('waiting');
    this.detail.set('');
    try {
      this.result.set(await action());
    } catch (error) {
      if (!(error instanceof SecureStorageError)) throw error;
      this.result.set(error.code);
      this.detail.set(error.message);
    }
    await this.refresh();
  }

  /** Never prompts, not even for the token. */
  private async refresh(): Promise<void> {
    try {
      const names = ['note', 'token'];
      const there = await Promise.all(names.map((name) => this.storage.hasItem(name)));
      this.stored.set(names.filter((_, i) => there[i]).join(' and ') || 'nothing');
    } catch (error) {
      this.stored.set(error instanceof SecureStorageError ? error.code : String(error));
    }
  }
}
