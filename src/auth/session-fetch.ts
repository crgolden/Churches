import { InjectionToken } from '@angular/core';
import { ROOT_SCOPE } from '../shared/injection-scope';

const STARTUP_SESSION_TOKEN_NAME = 'FETCHES_SESSION_ON_STARTUP';

export const FETCHES_SESSION_ON_STARTUP = new InjectionToken<boolean>(STARTUP_SESSION_TOKEN_NAME, {
  providedIn: ROOT_SCOPE,
  factory: () => true,
});
