import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ButtonGhostDangerSmallDirective,
  ButtonGhostDirective,
  ButtonPrimarySmallDirective,
  CardDirective,
  PageContainerDirective,
  PageSectionDirective,
} from '@crgolden/modules/primitives';
import { EyebrowDirective } from '../../shared/primitives/primitives';
import { ChurchApiService } from '../../shared/church.service';
import { MERGE_FIELD, PagedResult, UserCorrection } from '../../shared/models';
import { ROUTE_DATA_KEYS } from '../../app/app-paths';
import { ARIA_ROLES } from '../../shared/aria-roles';

export const LOAD_CORRECTIONS_FAILED = 'Failed to load corrections.';

const CORRECTION_APPROVED = 'Correction approved and applied.';

const APPROVE_CORRECTION_FAILED = 'Failed to approve correction.';

const CORRECTION_REJECTED = 'Correction rejected.';

const REJECT_CORRECTION_FAILED = 'Failed to reject correction.';

const TEMPLATE_URL = './moderation.component.html';

@Component({
  selector: 'app-moderation',
  imports: [
    DatePipe,
    RouterLink,
    ButtonGhostDangerSmallDirective,
    ButtonGhostDirective,
    ButtonPrimarySmallDirective,
    CardDirective,
    EyebrowDirective,
    PageContainerDirective,
    PageSectionDirective,
  ],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModerationComponent implements OnInit {
  protected readonly ariaRoles = ARIA_ROLES;

  private readonly api = inject(ChurchApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly corrections = signal<PagedResult<UserCorrection> | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly page = signal(1);

  protected readonly totalPages = computed(() => {
    const result = this.corrections();
    return result === null ? 1 : Math.max(1, Math.ceil(result.totalCount / result.pageSize));
  });

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      const resolved = (data[ROUTE_DATA_KEYS.corrections] ?? null) as PagedResult<UserCorrection> | null;
      if (resolved === null) {
        this.error.set(LOAD_CORRECTIONS_FAILED);
        return;
      }
      this.error.set(null);
      this.corrections.set(resolved);
      this.page.set(resolved.page);
    });
  }

  protected isMerge(correction: UserCorrection): boolean {
    return correction.field === MERGE_FIELD;
  }

  private load(page: number): void {
    this.loading.set(true);
    this.api.getCorrections(0, page).subscribe({
      next: result => {
        this.corrections.set(result);
        this.page.set(result.page);
        this.loading.set(false);
      },
      error: () => { this.error.set(LOAD_CORRECTIONS_FAILED); this.loading.set(false); },
    });
  }

  private reloadAfterMutation(): void {
    this.load(this.page());
  }

  protected approve(id: string, survivingId?: string): void {
    this.error.set(null);
    this.notice.set(null);
    this.api.approveCorrection(id, survivingId).subscribe({
      next: () => {
        this.notice.set(CORRECTION_APPROVED);
        this.reloadAfterMutation();
      },
      error: (err: HttpErrorResponse) => this.error.set(
        typeof err.error === 'string' && err.error.trim()
          ? err.error.trim()
          : APPROVE_CORRECTION_FAILED,
      ),
    });
  }

  protected reject(id: string): void {
    this.error.set(null);
    this.notice.set(null);
    this.api.rejectCorrection(id).subscribe({
      next: () => {
        this.notice.set(CORRECTION_REJECTED);
        this.reloadAfterMutation();
      },
      error: () => this.error.set(REJECT_CORRECTION_FAILED),
    });
  }
}
