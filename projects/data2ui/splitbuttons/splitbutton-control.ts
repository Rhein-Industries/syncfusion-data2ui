import { Component, computed, linkedSignal } from '@angular/core';
import { ControlComponent, asHtml } from '@rhein/syncfusion-data2ui';
import { DropDownButtonModule, SplitButtonModule } from '@syncfusion/ej2-angular-splitbuttons';

let menuId = 0;

@Component({
  selector: 'd2-split-button-control',
  imports: [DropDownButtonModule, SplitButtonModule],
  template: `
    @if (variant() === 'SplitButton') {
      <ejs-splitbutton
        [items]="items()"
        [content]="current()"
        [disabled]="disabled()"
        (select)="choose($event.item.id)"
        (click)="next()"
      />
    } @else {
      <button
        type="button"
        ejs-dropdownbutton
        [items]="items()"
        [content]="current()"
        [disabled]="disabled()"
        (select)="choose($event.item.id)"
      ></button>
    }
  `,
})
export class SplitButtonControl extends ControlComponent {
  private readonly itemPrefix = 'd2-menu-' + ++menuId + '-';
  protected readonly items = computed(() =>
    this.control().options.map((o, i) => ({ text: asHtml(o.label), id: this.itemPrefix + i })),
  );
  private readonly index = linkedSignal(() =>
    this.control().options.findIndex((o) => o.id === this.read('selectedId')),
  );
  protected readonly current = computed(() => this.items()[this.index()].text);

  protected choose(key: string) {
    const index = this.items().findIndex((item) => item.id === key);
    const option = this.control().options[index];
    if (!option || this.disabled()) return;
    this.index.set(index);
    this.edit()({ case: 'selectedId', value: option.id });
  }

  protected next() {
    this.choose(this.items()[(this.index() + 1) % this.items().length].id);
  }
}
