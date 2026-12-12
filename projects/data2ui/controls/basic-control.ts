import { Component, computed, linkedSignal } from '@angular/core';
import { ControlComponent, asHtml } from '@rhein/syncfusion-data2ui';
import {
  ButtonModule,
  CheckBoxModule,
  ChipListModule,
  FabModule,
  SpeedDialModule,
  RadioButtonModule,
  SwitchModule,
} from '@syncfusion/ej2-angular-buttons';
import {
  ColorPickerModule,
  MaskedTextBoxModule,
  NumericTextBoxModule,
  RatingModule,
  SliderModule,
  TextAreaModule,
  TextBoxModule,
} from '@syncfusion/ej2-angular-inputs';

let group = 0;

@Component({
  selector: 'd2-basic-control',
  imports: [
    ButtonModule,
    CheckBoxModule,
    ChipListModule,
    ColorPickerModule,
    FabModule,
    SpeedDialModule,
    MaskedTextBoxModule,
    NumericTextBoxModule,
    RadioButtonModule,
    RatingModule,
    SliderModule,
    SwitchModule,
    TextAreaModule,
    TextBoxModule,
  ],
  template: `
    @switch (variant()) {
      @case ('TextBox') {
        <ejs-textbox
          [value]="read('text')"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (input)="write($event.value)"
        />
      }
      @case ('MaskedTextBox') {
        <ejs-maskedtextbox
          [value]="read('text')"
          [mask]="control().mask"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          (change)="write($event.value)"
        />
      }
      @case ('TextArea') {
        <ejs-textarea
          [value]="read('text')"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          [rows]="3"
          width="100%"
          (input)="write($event.value)"
        />
      }
      @case ('NumericTextBox') {
        <ejs-numerictextbox
          [value]="read('number')"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          [min]="control().min ?? -1.7976931348623157e308"
          [max]="control().max ?? 1.7976931348623157e308"
          [step]="control().step ?? 1"
          (change)="number($event.value)"
        />
      }
      @case ('Slider') {
        <ejs-slider
          [value]="read('number')"
          [min]="control().min ?? 0"
          [max]="control().max ?? 100"
          [step]="control().step ?? 1"
          [enabled]="!disabled()"
          [attr.aria-label]="control().label"
          (change)="preview($event.value)"
          (changed)="$event.isInteracted && number($event.value)"
        />
        <output>{{ currentNumber() }}</output>
      }
      @case ('Rating') {
        <input
          ejs-rating
          [value]="read('number')"
          [itemsCount]="control().max ?? 5"
          [disabled]="disabled()"
          [attr.aria-label]="control().label"
          (valueChanged)="$event.isInteracted && number($event.value)"
        />
      }
      @case ('ColorPicker') {
        <input
          ejs-colorpicker
          type="color"
          [value]="read('text')"
          [disabled]="disabled()"
          [enableOpacity]="false"
          [attr.aria-label]="control().label"
          (change)="write($event.currentValue?.hex)"
        />
      }
      @case ('CheckBox') {
        <ejs-checkbox
          [checked]="read('checked')"
          [disabled]="disabled()"
          [htmlAttributes]="label()"
          (change)="toggle($event.checked)"
        />
      }
      @case ('Switch') {
        <ejs-switch
          [checked]="read('checked')"
          [disabled]="disabled()"
          [htmlAttributes]="label()"
          (change)="toggle($event.checked)"
        />
      }
      @case ('Button') {
        <button
          ejs-button
          type="button"
          [isPrimary]="pressed()"
          [attr.aria-pressed]="pressed()"
          [attr.disabled]="disabled() ? '' : null"
          (click)="toggle(!pressed())"
        >
          {{ control().label }}
        </button>
      }
      @case ('Fab') {
        <div class="floating" #target>
          <button
            ejs-fab
            type="button"
            [target]="target"
            position="MiddleCenter"
            [disabled]="disabled()"
            [isPrimary]="pressed()"
            [attr.aria-pressed]="pressed()"
            (click)="toggle(!pressed())"
          >
            {{ control().label }}
          </button>
        </div>
      }
      @case ('SpeedDial') {
        <div class="floating speed" #target>
          <button
            ejs-speeddial
            type="button"
            [target]="target"
            [items]="actions()"
            position="BottomCenter"
            [content]="plain(actions()[activeAction()].text)"
            [disabled]="disabled()"
            (clicked)="pickAction($event.item.id)"
          ></button>
        </div>
      }
      @case ('RadioButton') {
        <div class="options" role="radiogroup" [attr.aria-label]="control().label">
          @for (option of control().options; track option.id) {
            <ejs-radiobutton
              [label]="plain(option.label)"
              [name]="groupName"
              [value]="$index.toString()"
              [checked]="read('selectedId') === option.id"
              [disabled]="disabled()"
              (change)="edit()({ case: 'selectedId', value: option.id })"
            />
          }
        </div>
      }
      @case ('ChipList') {
        <ejs-chiplist
          [chips]="chips()"
          selection="Single"
          [selectedChips]="selected()"
          [enabled]="!disabled()"
          [attr.aria-label]="control().label"
          (click)="choose($event.index, $event.selected)"
        />
      }
    }
  `,
  styles: `
    .floating {
      position: relative;
      height: 72px;
    }
    .speed {
      height: 260px;
    }
    .options {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    output {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class BasicControl extends ControlComponent {
  protected readonly groupName = 'd2-radio-' + ++group;
  protected readonly plain = asHtml;
  protected readonly label = computed(() => ({ 'aria-label': this.control().label }));
  protected readonly pressed = linkedSignal(() => this.read('checked'));
  protected readonly currentNumber = linkedSignal(() => this.read('number'));
  protected readonly chips = computed(() => this.control().options.map((o) => ({ text: o.label })));
  protected readonly selected = computed(() => [
    this.control().options.findIndex((o) => o.id === this.read('selectedId')),
  ]);

  protected readonly actions = computed(() =>
    this.chips().map((item, i) => ({ ...item, id: this.groupName + '-' + i })),
  );
  protected readonly activeAction = linkedSignal(() => this.selected()[0]);

  protected pickAction(id: string | undefined) {
    const index = this.actions().findIndex((action) => action.id === id);
    if (index < 0 || this.disabled()) return;
    this.activeAction.set(index);
    this.choose(index, true);
  }

  protected write(value: string | null | undefined) {
    if (value !== undefined) this.edit()({ case: 'text', value: value ?? '' });
  }

  protected toggle(value: boolean | undefined) {
    if (value === undefined) return;
    this.pressed.set(value);
    this.edit()({ case: 'checked', value });
  }

  /** While dragging, only update the display. Syncfusion emits changed on release or keyboard commit. */
  protected preview(value: number | number[] | undefined) {
    if (typeof value === 'number') this.currentNumber.set(value);
  }

  protected number(value: number | null | undefined) {
    if (value === undefined) return;
    if (value !== null) this.currentNumber.set(value);
    this.edit()(value === null ? null : { case: 'number', value });
  }

  protected choose(index: number | undefined, selected: boolean) {
    if (index === undefined) return;
    this.edit()(selected ? { case: 'selectedId', value: this.control().options[index].id } : null);
  }
}
