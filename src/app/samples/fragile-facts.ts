import { Component } from '@angular/core';
import { type DataOf, SectionComponent } from '@rhein/syncfusion-data2ui/section';

/** Ein Abschnitt mit einem Fehler: Er rechnet damit, dass es immer eine Angabe gibt. */
@Component({
  selector: 'sample-fragile-facts',
  template: `{{ data().facts[0].label }}: {{ data().facts[0].value }}`,
})
export class FragileFacts extends SectionComponent<DataOf<'facts'>> {}
