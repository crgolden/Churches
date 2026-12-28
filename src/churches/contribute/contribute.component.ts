import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonPrimaryDirective, CardDirective } from '@crgolden/modules/primitives';
import { ChurchApiService } from '../../shared/church.service';
import { Church, Denomination, UNKNOWN_WORSHIP_STYLE_LABEL, WORSHIP_STYLES } from '../../shared/models';
import { ROUTE_DATA_KEYS } from '../../app/app-paths';
import {
  CORRECTABLE_FIELDS,
  CorrectableField,
  CORRECTABLE_FIELD_KEYS,
  FieldKind,
  FIELD_KINDS,
} from '../../shared/correctable-fields';
import { ARIA_ROLES } from '../../shared/aria-roles';
import { CONTRIBUTE_ERROR_MESSAGES, ContributeError, CONTRIBUTE_ERRORS } from './contribute-errors';

const CORRECTION_SUBMITTED = 'Your correction has been submitted for review.';

const YES_LABEL = 'Yes';

const NO_LABEL = 'No';

const TEMPLATE_URL = './contribute.component.html';

@Component({
  selector: 'app-contribute',
  imports: [ButtonPrimaryDirective, CardDirective],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContributeComponent implements OnInit {
  protected readonly ariaRoles = ARIA_ROLES;

  private readonly api = inject(ChurchApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  public readonly church = signal<Church | null>(null);
  public readonly field = signal<string>(CORRECTABLE_FIELD_KEYS.canonicalName);
  public readonly newValue = signal<string | null>(null);
  public readonly submitting = signal(false);
  public readonly submitted = signal(false);
  public readonly error = signal<ContributeError | null>(null);
  protected readonly fields = CORRECTABLE_FIELDS;

  protected readonly errorMessage = computed(() => {
    const error = this.error();
    return error === null ? null : CONTRIBUTE_ERROR_MESSAGES[error];
  });

  protected readonly submissionAnnouncement = computed(() =>
    this.submitted() ? CORRECTION_SUBMITTED : null,
  );

  protected readonly worshipStyles = WORSHIP_STYLES;
  protected readonly denominations = signal<Denomination[]>([]);

  protected readonly kind = computed<FieldKind>(
    () => CORRECTABLE_FIELDS.find(f => f.key === this.field())?.kind ?? FIELD_KINDS.text,
  );

  protected readonly currentValue = computed(() => {
    const church = this.church();
    if (church === null) {
      return null;
    }

    const current = church[this.field() as CorrectableField];
    if (current === null || current === undefined) {
      return null;
    }

    return this.describe(current);
  });

  ngOnInit(): void {
    this.church.set(this.route.snapshot.data[ROUTE_DATA_KEYS.church] as Church);
    this.denominations.set((this.route.snapshot.data[ROUTE_DATA_KEYS.denominations] ?? []) as Denomination[]);
  }

  private describe(current: string | number | boolean): string {
    switch (this.kind()) {
      case FIELD_KINDS.worshipStyle:
        return WORSHIP_STYLES.find(s => s.value === current)?.label ?? UNKNOWN_WORSHIP_STYLE_LABEL;
      case FIELD_KINDS.denomination:
        return this.denominations().find(d => d.id === current)?.name ?? String(current);
      case FIELD_KINDS.boolean:
        return current === true ? YES_LABEL : NO_LABEL;
      default:
        return String(current);
    }
  }

  public onFieldChange(field: string): void {
    this.field.set(field);
    this.newValue.set(null);
    this.error.set(null);
  }

  public submit(): void {
    const c = this.church();
    const typed = this.newValue()?.trim();
    if (!c || !this.field() || !typed) return;
    const fieldKey = this.field() as CorrectableField;
    const current = c[fieldKey];
    const oldValue = current != null ? String(current) : null;
    if (typed === oldValue) {
      this.error.set(CONTRIBUTE_ERRORS.alreadyHasValue);
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.api.submitCorrection(c.id, this.field(), oldValue, typed).subscribe({
      next: () => { this.submitted.set(true); this.submitting.set(false); },
      error: () => { this.error.set(CONTRIBUTE_ERRORS.submitFailed); this.submitting.set(false); },
    });
  }
}
