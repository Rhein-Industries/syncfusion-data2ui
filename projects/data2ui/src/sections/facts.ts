import { Component } from '@angular/core';
import type { Facts } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

@Component({
  selector: 'd2-facts',
  template: `<dl class="d2-facts">
    @for (fact of data().facts; track $index) {
      <dt>{{ fact.label }}</dt>
      <dd>{{ fact.value }}</dd>
    }
  </dl>`,
})
export class FactsSection extends SectionComponent<Facts> {}
