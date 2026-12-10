import { NgComponentOutlet } from '@angular/common';
import { Component, computed, resource } from '@angular/core';
import type { Measurements } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

/**
 * Das Chart-Paket ist gross und wird erst geladen, wenn ein Case Messwerte hat. Scheitert das Laden,
 * etwa weil die Verbindung kurz weg war, lässt es sich wiederholen.
 */
@Component({
  selector: 'd2-measurements',
  imports: [NgComponentOutlet],
  template: `
    @if (!usable()) {
      <p class="d2-note">{{ data().name }}: noch keine Messwerte.</p>
    } @else if (chart.error()) {
      <p class="d2-error">Das Diagramm liess sich nicht laden.</p>
      <button type="button" class="e-btn e-small" (click)="chart.reload()">Nochmals versuchen</button>
    } @else if (chart.value(); as component) {
      <ng-container *ngComponentOutlet="component; inputs: { data: data() }" />
    } @else {
      <div class="d2-chart"></div>
    }
  `,
})
export class MeasurementsSection extends SectionComponent<Measurements> {
  protected readonly chart = resource({
    loader: () => import('./measurements-chart').then((module) => module.MeasurementsChart),
  });
  /** Ohne einen einzigen gültigen Punkt gäbe es nichts zu zeichnen. */
  protected readonly usable = computed(() => this.data().points.some(({ at, value }) => at && Number.isFinite(value)));
}
