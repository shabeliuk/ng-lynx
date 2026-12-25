import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { USERS } from './users.js';

/** The `:id` from the route, and `Location.back()`. Both work as on the web. */
@Component({
  selector: 'app-user-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'demo-body' },
  template: `
    <view class="demo-card">
      <text class="demo-heading">{{ user?.name ?? 'Nobody here' }}</text>
      <text class="demo-text">{{ user?.role }}</text>
      <text class="demo-status">Opened from /users/{{ id }}</text>
    </view>
    <view class="demo-button demo-quiet" (tap)="location.back()"><text class="demo-button-label">Back</text></view>
  `,
})
export class UserDetailComponent {
  protected readonly location = inject(Location);
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly user = USERS.find((user) => String(user.id) === this.id);
}
