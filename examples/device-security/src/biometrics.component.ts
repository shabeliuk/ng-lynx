import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { BiometricsError, LynxBiometrics, type BiometricsAvailability } from 'ng-lynx-biometrics';

/**
 * What the phone says about its sensor, and the prompt with and without the passcode as a way out.
 * Lynx Explorer and the web preview have no native module, so there it reads "unavailable".
 */
@Component({
  selector: 'app-biometrics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card">
        <text class="demo-heading">This phone</text>
        <text class="demo-value">Sensor: {{ phone()?.type ?? '…' }}</text>
        <text class="demo-value">Status: {{ phone()?.status ?? '…' }}</text>
        <text class="demo-value">Passcode set: {{ phone() ? (phone()!.deviceCredential ? 'yes' : 'no') : '…' }}</text>
        @if (phone()?.status === 'unavailable') {
          <text class="demo-text">This host app has no biometrics module. Lynx Explorer and the browser have none: the README says how to run this on a phone.</text>
        }
      </view>

      <view class="demo-button" (tap)="ask(false)"><text class="demo-button-label">Confirm it's you</text></view>
      <view class="demo-button demo-quiet" (tap)="ask(true)"><text class="demo-button-label">Confirm, or use the passcode</text></view>
      <view class="demo-button demo-quiet" (tap)="askTwice()"><text class="demo-button-label">Ask twice at once</text></view>
      <view class="demo-button demo-quiet" (tap)="refresh()"><text class="demo-button-label">Check the phone again</text></view>

      <text class="demo-status">Result: {{ result() }}</text>
      <text class="demo-text">{{ detail() }}</text>
    </scroll-view>
  `,
})
export class BiometricsScreen {
  private readonly biometrics = inject(LynxBiometrics);

  readonly phone = signal<BiometricsAvailability | null>(null);
  readonly result = signal('nothing asked yet');
  readonly detail = signal('');

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.phone.set(await this.biometrics.availability());
  }

  async ask(allowDeviceCredential: boolean): Promise<void> {
    this.show('waiting', '');
    const { code, message } = await this.confirm(allowDeviceCredential);
    this.show(code, message);
    await this.refresh();
  }

  /** The second prompt is refused while the first is open. */
  async askTwice(): Promise<void> {
    this.show('waiting', '');
    const first = this.confirm(false);
    const second = await this.confirm(false);
    this.show(`second ${second.code}`, second.message);
    this.show(`first ${(await first).code}, second ${second.code}`, second.message);
  }

  private async confirm(allowDeviceCredential: boolean): Promise<{ code: string; message: string }> {
    try {
      await this.biometrics.authenticate({ reason: 'Show that this is your phone', allowDeviceCredential });
      return { code: 'confirmed', message: '' };
    } catch (error) {
      if (error instanceof BiometricsError) return { code: error.code, message: error.message };
      throw error;
    }
  }

  private show(result: string, detail: string): void {
    this.result.set(result);
    this.detail.set(detail);
  }
}
