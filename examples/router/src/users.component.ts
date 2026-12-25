import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { USERS } from './users.js';

/**
 * A list whose rows open `/users/:id`. `RouterLink` listens for a click, which Lynx doesn't have,
 * so a `(tap)` calls the router instead.
 */
@Component({
  selector: 'app-users',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'demo-body' },
  template: `
    @for (user of users; track user.id) {
      <view class="demo-card" (tap)="router.navigate(['/users', user.id])">
        <text class="demo-heading">{{ user.name }}</text>
        <text class="demo-text">{{ user.role }}</text>
      </view>
    }
  `,
})
export class UsersComponent {
  protected readonly router = inject(Router);
  protected readonly users = USERS;
}
