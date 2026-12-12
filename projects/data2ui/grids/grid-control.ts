import { Component, computed } from '@angular/core';
import { ControlComponent } from '@rhein/syncfusion-data2ui';
import { GridModule, SortService } from '@syncfusion/ej2-angular-grids';

@Component({
  selector: 'd2-grid-control',
  imports: [GridModule],
  providers: [SortService],
  template: `
    <ejs-grid [dataSource]="rows()" [allowSorting]="true" [allowSelection]="false" [allowTextWrap]="true">
      <e-columns>
        @for (title of read('table').columns; track $index; let i = $index) {
          <e-column [field]="'c' + i">
            <ng-template #headerTemplate>{{ title }}</ng-template>
            <ng-template #template let-row>{{ row['c' + i] }}</ng-template>
          </e-column>
        }
      </e-columns>
    </ejs-grid>
  `,
})
export class GridControl extends ControlComponent {
  // Local column keys keep user-supplied column titles out of field paths.
  protected readonly rows = computed(() =>
    this.read('table').rows.map((row) => Object.fromEntries(row.cells.map((value, i) => ['c' + i, value]))),
  );
}
