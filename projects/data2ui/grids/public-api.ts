import { NgComponentOutlet } from '@angular/common';
import { Component, resource } from '@angular/core';
import { controlGroup, TicketsSection } from '@rhein/syncfusion-data2ui';

/** Import the Syncfusion grid only when a ticket section is rendered. */
@Component({
  selector: 'd2-tickets-with-grid',
  imports: [NgComponentOutlet],
  template: `
    @if (grid.error()) {
      <p class="d2-error">{{ texts.sectionBroken }}</p>
      <button type="button" class="e-btn e-small" (click)="grid.reload()">{{ texts.retry }}</button>
    } @else if (grid.value(); as component) {
      <ng-container *ngComponentOutlet="component; inputs: { rows: rows() }" />
    } @else {
      <p class="d2-note" aria-busy="true">{{ texts.loading }}</p>
    }
  `,
})
export class TicketsGridSection extends TicketsSection {
  protected readonly grid = resource({
    loader: () => import('./tickets-grid').then((module) => module.TicketsGrid),
  });
}

export const gridControls = controlGroup(
  { Grid: 'table' },
  () => import('./grid-control').then((m) => m.GridControl),
  false,
);
