import { RenderMode, ServerRoute } from '@angular/ssr';
import { APP_PATHS, HOME_PATH, SLUG_PARAMETER } from './app-paths';

export const serverRoutes: ServerRoute[] = [
  { path: HOME_PATH, renderMode: RenderMode.Server },
  { path: APP_PATHS.churches, renderMode: RenderMode.Server },
  { path: `${APP_PATHS.churches}/:${SLUG_PARAMETER}`, renderMode: RenderMode.Server },
  { path: `${APP_PATHS.contribute}/:${SLUG_PARAMETER}`, renderMode: RenderMode.Client },
  { path: APP_PATHS.adminModeration, renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
