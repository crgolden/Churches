export const CONTRIBUTE_ERRORS = {
  alreadyHasValue: 'already-has-value',
  submitFailed: 'submit-failed',
} as const;

export type ContributeError = (typeof CONTRIBUTE_ERRORS)[keyof typeof CONTRIBUTE_ERRORS];

export const CONTRIBUTE_ERROR_MESSAGES: Readonly<Record<ContributeError, string>> = {
  [CONTRIBUTE_ERRORS.alreadyHasValue]: 'This field already has that value. Please enter a different correction.',
  [CONTRIBUTE_ERRORS.submitFailed]: 'Failed to submit. Please try again.',
};
