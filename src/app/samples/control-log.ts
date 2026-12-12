import { Injectable, computed, signal } from '@angular/core';
import { equals, toJson } from '@bufbuild/protobuf';

import {
  type Control,
  ControlSchema,
  ControlDataSchema,
  type ControlRegistry,
  type SubmitInputRequest,
  SubmitInputRequestSchema,
} from '@rhein/syncfusion-data2ui';
import { observeCase } from './observe-case';
import { catalog, demoControls as allowed } from './control-catalog';

export const groups = Object.entries(catalog).map(([label, entries]) => ({ label, names: Object.keys(entries) }));

// An app can choose tighter groups than the wire type. A colour is text too, but a
// project name would make a poor ColorPicker value.
const alternatives = [
  ['DatePicker', 'Calendar'],
  ['TextBox', 'TextArea', 'AutoComplete'],
  ['NumericTextBox', 'Slider'],
  ['CheckBox', 'Switch', 'Button', 'Fab'],
  ['RadioButton', 'ChipList', 'DropDownList', 'ComboBox', 'DropDownButton', 'SplitButton', 'SpeedDial'],
  ['MultiSelect', 'ListBox'],
  ['Card', 'Badge', 'Message', 'Tooltip', 'Dialog', 'Toast', 'AppBar'],
  ['Accordion', 'Tab', 'Toolbar', 'Stepper', 'Breadcrumb', 'Menu', 'ContextMenu', 'Carousel'],
  ['Chart', 'ColumnChart', 'BarChart', 'AreaChart', 'PieChart', 'DoughnutChart'],
];

/** Each option opens a different live case. Only the host decides which renderer to use. */
@Injectable()
export class ControlLog {
  readonly selection = signal(allowed['DatePicker'] ? 'DatePicker' : 'Switch');
  readonly mode = signal('allow');
  readonly requested = computed(() => allowed[this.selection()]);
  readonly caseId = computed(() => 'CONTROL-' + this.selection());
  readonly alternatives = computed(() => {
    const name = this.selection();
    const group = alternatives.find((names) => names.includes(name)) ?? [];
    return group.filter((other) => other !== name && allowed[other]).map((other) => allowed[other]);
  });
  readonly registry = computed<ControlRegistry>(() => {
    if (this.mode() === 'block') return {};
    const key = this.selection();
    if (this.mode() === 'manual' && this.requested().autoSave)
      return { [key]: { ...this.requested(), autoSave: false } };
    const renderer =
      this.mode() === 'allow' ? this.requested() : this.alternatives().find((r) => r.name === this.mode());
    return renderer ? { [key]: renderer } : {};
  });

  private readonly field = signal<Control | null>(null);
  private readonly sent = signal<SubmitInputRequest | null>(null);
  readonly received = computed(() => this.field() && toJson(ControlSchema, this.field()!));
  readonly submitted = computed(() => this.sent() && toJson(SubmitInputRequestSchema, this.sent()!));
  readonly confirmed = computed(() => {
    const input = this.sent()?.input;
    const value = this.field()?.data;
    return input?.case === 'control' && input.value.data && value && equals(ControlDataSchema, input.value.data, value);
  });

  select(name: string) {
    if (name === this.selection()) return;
    this.field.set(null);
    this.sent.set(null);
    this.selection.set(name);
    this.mode.set('allow');
  }

  changeMode(mode: string) {
    this.sent.set(null);
    this.mode.set(mode);
  }

  readonly interceptor = observeCase(
    (view) => {
      const content = view.sections[0]?.content;
      if (view.caseId === this.caseId() && content?.case === 'control') this.field.set(content.value);
    },
    (input) => {
      if (input.caseId === this.caseId()) this.sent.set(input);
    },
  );
}
