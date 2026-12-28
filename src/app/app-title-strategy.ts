import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { pageTitle } from '../shared/page-title';
import { ROOT_SCOPE } from '../shared/injection-scope';

@Injectable({ providedIn: ROOT_SCOPE })
export class AppTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot);
    if (routeTitle) {
      this.title.setTitle(pageTitle(routeTitle));
    }
  }
}
