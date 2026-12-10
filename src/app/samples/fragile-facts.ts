import { Component } from '@angular/core';
import { type DataOf, SectionComponent } from '@rhein/syncfusion-data2ui/section';

/** A section with a bug: it assumes that there is always at least one fact. */
@Component({
  selector: 'sample-fragile-facts',
  template: `{{ data().facts[0].label }}: {{ data().facts[0].value }}`,
})
export class FragileFacts extends SectionComponent<DataOf<'facts'>> {}
