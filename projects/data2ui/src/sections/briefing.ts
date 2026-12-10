import { Component, computed } from '@angular/core';
import type { Briefing } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

@Component({
  selector: 'd2-briefing',
  template: `@for (paragraph of paragraphs(); track $index) {
    <p>{{ paragraph }}</p>
  }`,
})
export class BriefingSection extends SectionComponent<Briefing> {
  protected readonly paragraphs = computed(() => this.data().text.split(/\n\s*\n/));
}
