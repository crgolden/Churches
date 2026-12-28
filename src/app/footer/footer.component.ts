import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageContainerDirective } from '@crgolden/modules/primitives';

const TEMPLATE_URL = './footer.component.html';

@Component({
  selector: 'app-footer',
  imports: [PageContainerDirective],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  protected readonly year = new Date().getFullYear();
}
