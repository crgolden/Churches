import { ChangeDetectionStrategy, Component, OnInit, inject, RESPONSE_INIT } from '@angular/core';
import { HttpStatusCode } from '@angular/common/http';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ButtonPrimaryDirective, PageContainerDirective } from '@crgolden/modules/primitives';
import { SeoService } from '../seo.service';
import { PAGE_TITLES, pageTitle } from '../page-title';
import { META_NAMES } from '../seo-contract';

export const NOT_FOUND_DESCRIPTION = 'The page you requested could not be found.';

const TEMPLATE_URL = './not-found.component.html';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, ButtonPrimaryDirective, PageContainerDirective],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly seo = inject(SeoService);
  private readonly responseInit = inject(RESPONSE_INIT);

  ngOnInit(): void {
    if (this.responseInit) {
      this.responseInit.status = HttpStatusCode.NotFound;
    }
    this.title.setTitle(pageTitle(PAGE_TITLES.pageNotFound));
    this.meta.updateTag({ name: META_NAMES.description, content: NOT_FOUND_DESCRIPTION });
    this.seo.setNoIndex();
  }
}
