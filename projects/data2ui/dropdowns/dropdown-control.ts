import { Component, computed } from '@angular/core';
import { ControlComponent } from '@rhein/syncfusion-data2ui';
import {
  AutoCompleteModule,
  ComboBoxModule,
  DropDownListModule,
  DropDownTreeModule,
  ListBoxModule,
  MentionModule,
  MultiSelectModule,
} from '@syncfusion/ej2-angular-dropdowns';

@Component({
  selector: 'd2-dropdown-control',
  imports: [
    AutoCompleteModule,
    ComboBoxModule,
    DropDownListModule,
    DropDownTreeModule,
    ListBoxModule,
    MentionModule,
    MultiSelectModule,
  ],
  template: `
    @switch (variant()) {
      @case ('DropDownList') {
        <ejs-dropdownlist
          [dataSource]="choices()"
          [fields]="fields"
          [value]="selected()"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="$event.isInteracted && choose($event.value)"
        />
      }
      @case ('ComboBox') {
        <ejs-combobox
          [dataSource]="choices()"
          [fields]="fields"
          [allowCustom]="false"
          [value]="selected()"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="$event.isInteracted && choose($event.value)"
        />
      }
      @case ('AutoComplete') {
        <ejs-autocomplete
          [dataSource]="suggestions()"
          [value]="read('text')"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="write($event.value)"
        />
      }
      @case ('Mention') {
        <textarea
          #editor
          class="e-input"
          rows="3"
          [value]="read('text')"
          [disabled]="disabled()"
          [attr.aria-label]="control().label"
          (input)="write(editor.value)"
        ></textarea>
        <ejs-mention
          [target]="editor"
          [dataSource]="suggestions()"
          [showMentionChar]="true"
          [highlight]="false"
          (change)="write(editor.value)"
        />
      }
      @case ('MultiSelect') {
        <ejs-multiselect
          [dataSource]="choices()"
          [fields]="fields"
          [value]="selection()"
          [changeOnBlur]="false"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="many($event.value)"
        />
      }
      @case ('ListBox') {
        <ejs-listbox
          [dataSource]="choices()"
          [fields]="fields"
          [value]="selection()"
          [enabled]="!disabled()"
          [selectionSettings]="{ mode: 'Multiple' }"
          [attr.aria-label]="control().label"
          (change)="many($event.value)"
        />
      }
      @case ('DropDownTree') {
        <ejs-dropdowntree
          [fields]="tree()"
          [value]="[selected()]"
          [changeOnBlur]="false"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="$event.isInteracted && choose($event.value?.[0] ?? null)"
        />
      }
    }
  `,
})
export class DropdownControl extends ControlComponent {
  protected readonly label = computed(() => ({ 'aria-label': this.control().label }));
  protected readonly fields = { text: 'label', value: 'key' };
  // The widget uses local keys. Only the wire protocol sees the original IDs.
  private readonly keys = computed(() => new Map(this.control().options.map((option, i) => [option.id, String(i)])));
  protected readonly choices = computed(() => {
    const parents = new Set(this.control().options.map((o) => o.parentId));
    return this.control().options.map((o, i) => ({
      key: String(i),
      label: o.label,
      parent: this.keys().get(o.parentId),
      childrenPresent: parents.has(o.id),
    }));
  });
  protected readonly tree = computed(() => ({
    dataSource: this.choices(),
    value: 'key',
    text: 'label',
    parentValue: 'parent',
    hasChildren: 'childrenPresent',
  }));
  protected readonly suggestions = computed(() => this.control().options.map((o) => o.label));
  protected readonly selected = computed(() => this.keys().get(this.read('selectedId'))!);
  protected readonly selection = computed(() => this.read('selection').ids.map((id) => this.keys().get(id)!));

  protected choose(key: string | null | undefined) {
    if (key === undefined) return;
    const id = key === null || key === '' ? undefined : this.control().options[Number(key)]?.id;
    this.edit()(id ? { case: 'selectedId', value: id } : null);
  }

  protected write(value: string | null | undefined) {
    if (value !== undefined) this.edit()({ case: 'text', value: value ?? '' });
  }

  protected many(keys: string[] | null | undefined) {
    if (keys === undefined) return;
    const ids = (keys ?? []).map((key) => this.control().options[Number(key)]?.id ?? '');
    this.edit()({ case: 'selection', value: { ids } });
  }
}
