import { ChangeDetectionStrategy, Component, inject, Injectable, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet, type Routes } from '@angular/router';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/** Opened by a button, and counts the times the guard turned a navigation away. */
@Injectable({ providedIn: 'root' })
export class Gate {
  readonly open = signal(false);
  readonly blocked = signal(0);
}

@Component({
  selector: 'app-nested-a',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <text class="line" [flatten]="false">Child A, tab: {{ tab() }}</text>
    <view class="button" [flatten]="false" accessibility-label="Next tab" (tap)="nextTab()">
      <text class="button-label">Next tab</text>
    </view>
  `,
})
export class NestedAComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly tab = signal(this.route.snapshot.queryParamMap.get('tab') ?? 'none');

  constructor() {
    this.route.queryParamMap.subscribe((params) => this.tab.set(params.get('tab') ?? 'none'));
  }

  protected nextTab(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: 'two' }, queryParamsHandling: 'merge' });
  }
}

@Component({
  selector: 'app-nested-b',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <text class="line" [flatten]="false">Child B</text>
    <text class="line" [flatten]="false">Resolved: {{ note }}</text>
    <text class="line" [flatten]="false">Route data: {{ kind }}</text>
  `,
})
export class NestedBComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly note = this.route.snapshot.data['note'];
  protected readonly kind = this.route.snapshot.data['kind'];
}

@Component({
  selector: 'app-nested-locked',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `<text class="line" [flatten]="false">Locked child shown</text>`,
})
export class NestedLockedComponent {}

/** A parent with an outlet, three children, a resolver, a guard and a redirect. */
@Component({
  selector: 'app-nested',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS, RouterOutlet],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Nested routes</text>
      <view class="nested-links" [flatten]="false">
        <view class="button nested-link" [flatten]="false" accessibility-label="Go to A" (tap)="go('/nested/a?tab=one')">
          <text class="button-label">Go to A</text>
        </view>
        <view class="button nested-link" [flatten]="false" accessibility-label="Go to B" (tap)="go('/nested/b')">
          <text class="button-label">Go to B</text>
        </view>
        <view class="button nested-link" [flatten]="false" accessibility-label="Go to locked" (tap)="go('/nested/locked')">
          <text class="button-label">Go to locked</text>
        </view>
        <view class="button nested-link" [flatten]="false" accessibility-label="Open gate" (tap)="gate.open.set(true)">
          <text class="button-label">Open gate</text>
        </view>
      </view>
      <text class="line" [flatten]="false">Guard turned away: {{ gate.blocked() }}</text>
      <router-outlet />
    </view>
  `,
})
export class NestedComponent {
  private readonly router = inject(Router);
  protected readonly gate = inject(Gate);

  protected go(url: string): void {
    void this.router.navigateByUrl(url);
  }
}

export const nestedRoutes: Routes = [
  { path: '', redirectTo: 'a', pathMatch: 'full' },
  { path: 'a', component: NestedAComponent },
  {
    path: 'b',
    component: NestedBComponent,
    data: { kind: 'static data' },
    resolve: { note: () => new Promise<string>((resolve) => setTimeout(() => resolve('after a 300 ms resolver'), 300)) },
  },
  {
    path: 'locked',
    component: NestedLockedComponent,
    canActivate: [
      () => {
        const gate = inject(Gate);
        if (gate.open()) return true;
        gate.blocked.update((n) => n + 1);
        return false;
      },
    ],
  },
];
