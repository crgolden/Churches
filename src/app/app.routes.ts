import { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';
import { modGuard } from '../auth/mod.guard';
import { SearchComponent } from '../churches/search/search.component';
import { ChurchListComponent } from '../churches/list/church-list.component';
import { ChurchDetailComponent } from '../churches/detail/church-detail.component';
import { ContributeComponent } from '../churches/contribute/contribute.component';
import { ModerationComponent } from '../admin/moderation/moderation.component';
import { NotFoundComponent } from '../shared/not-found/not-found.component';
import { denominationsResolver } from '../churches/search/denominations.resolver';
import { churchCountResolver } from '../churches/search/church-count.resolver';
import { churchListResolver } from '../churches/list/church-list.resolver';
import { churchDetailResolver } from '../churches/detail/church-detail.resolver';
import { moderationResolver } from '../admin/moderation/moderation.resolver';
import { contributeChurchResolver } from '../churches/contribute/contribute.resolver';
import { PAGE_TITLES } from '../shared/page-title';
import { APP_PATHS, HOME_PATH, ROUTE_DATA_KEYS, SLUG_PARAMETER } from './app-paths';

const RERUN_ON_PARAMETER_CHANGE = 'paramsOrQueryParamsChange';

export const routes: Routes = [
  {
    path: HOME_PATH,
    component: SearchComponent,
    resolve: {
      [ROUTE_DATA_KEYS.denominations]: denominationsResolver,
      [ROUTE_DATA_KEYS.churchCount]: churchCountResolver,
    },
    title: PAGE_TITLES.home,
  },
  {
    path: APP_PATHS.churches,
    component: ChurchListComponent,
    resolve: { [ROUTE_DATA_KEYS.results]: churchListResolver },
    runGuardsAndResolvers: RERUN_ON_PARAMETER_CHANGE,
    title: PAGE_TITLES.browseChurches,
  },
  {
    path: `${APP_PATHS.churches}/:${SLUG_PARAMETER}`,
    component: ChurchDetailComponent,
    resolve: { [ROUTE_DATA_KEYS.church]: churchDetailResolver },
  },
  {
    path: `${APP_PATHS.contribute}/:${SLUG_PARAMETER}`,
    component: ContributeComponent,
    canActivate: [authGuard],
    resolve: {
      [ROUTE_DATA_KEYS.church]: contributeChurchResolver,
      [ROUTE_DATA_KEYS.denominations]: denominationsResolver,
    },
    title: PAGE_TITLES.suggestACorrection,
  },
  {
    path: APP_PATHS.adminModeration,
    component: ModerationComponent,
    canActivate: [modGuard],
    resolve: { [ROUTE_DATA_KEYS.corrections]: moderationResolver },
    runGuardsAndResolvers: RERUN_ON_PARAMETER_CHANGE,
    title: PAGE_TITLES.moderation,
  },
  { path: '**', component: NotFoundComponent, title: PAGE_TITLES.pageNotFound },
];
