import { timestampDate } from '@bufbuild/protobuf/wkt';
import type { ControlRegistry, ControlRenderer } from './control-component';
import type { Control, ControlData } from './gen/rhein/data2ui/v1/data2ui_pb';

type Limits = { entries: number; characters: number };

/** Never look up a server-supplied name on Object.prototype. */
export function registered(controls: ControlRegistry | undefined, name: string): ControlRenderer | undefined {
  return controls && Object.hasOwn(controls, name) ? controls[name] : undefined;
}

const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function isDate(s: string): boolean {
  // Match the supported date range of the calendar controls.
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(s)) return false;
  const date = new Date(s + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === s;
}

/** Check the entire value. Truncating a selection or an editable field could silently change a save. */
export function validControl(
  renderer: ControlRenderer,
  field: Control,
  data: ControlData | undefined,
  limits: Limits,
): boolean {
  const v = data?.value;
  const text = (s: string) => s.length <= limits.characters;
  if (!v?.case || renderer.kind !== v.case || !field.label.trim() || !text(field.label)) return false;
  if (!field.component.trim() || field.component.length > 100 || field.options.length > limits.entries) return false;
  const ids = new Set<string>();
  for (const option of field.options) {
    if (
      !option.id.trim() ||
      option.id.length > 100 ||
      ids.has(option.id) ||
      !option.label.trim() ||
      !text(option.label) ||
      !text(option.description)
    )
      return false;
    if (option.parentId && !ids.has(option.parentId)) return false;
    ids.add(option.id);
  }
  switch (v.case) {
    case 'checked':
      return true;
    case 'text': {
      if (!text(v.value)) return false;
      const names = [renderer.name, field.component];
      if (names.includes('ColorPicker') && !/^#[a-fA-F0-9]{6}$/.test(v.value)) return false;
      if (names.includes('MaskedTextBox')) {
        return (
          /^[0 ()-]{1,64}$/.test(field.mask) &&
          /^\d+$/.test(v.value) &&
          v.value.length === field.mask.split('0').length - 1
        );
      }
      return !field.mask;
    }
    case 'number': {
      const { min, max, step } = field;
      if (![v.value, min, max, step].every((n) => n === undefined || Number.isFinite(n))) return false;
      if ((min !== undefined && v.value < min) || (max !== undefined && v.value > max)) return false;
      if (step !== undefined) {
        if (step <= 0) return false;
        const offset = (v.value - (min ?? 0)) / step;
        if (!Number.isFinite(offset) || Math.abs(offset - Math.round(offset)) > 1e-7) return false;
      }
      if (renderer.name === 'Rating' || field.component === 'Rating') {
        return (
          Number.isInteger(v.value) &&
          v.value >= 0 &&
          v.value <= (max ?? 5) &&
          Number.isInteger(max ?? 5) &&
          (max ?? 5) >= 1 &&
          (max ?? 5) <= 20
        );
      }
      if (renderer.name === 'Slider' || field.component === 'Slider') {
        return (
          (min ?? 0) < (max ?? 100) &&
          v.value >= (min ?? 0) &&
          v.value <= (max ?? 100) &&
          ((max ?? 100) - (min ?? 0)) / (step ?? 1) <= 10_000
        );
      }
      return true;
    }
    case 'date':
      return isDate(v.value);
    case 'time':
      return isTime(v.value);
    case 'dateTime':
      return v.value.length === 16 && v.value[10] === 'T' && isDate(v.value.slice(0, 10)) && isTime(v.value.slice(11));
    case 'dateRange':
      return isDate(v.value.start) && isDate(v.value.end) && v.value.start <= v.value.end;
    case 'selectedId':
      return ids.has(v.value);
    case 'selection': {
      const selected = v.value.ids;
      return (
        selected.length <= limits.entries &&
        new Set(selected).size === selected.length &&
        selected.every((id) => ids.has(id))
      );
    }
    case 'table': {
      const { columns, rows } = v.value;
      return (
        columns.length > 0 &&
        columns.length <= limits.entries &&
        columns.every(text) &&
        rows.length <= limits.entries &&
        rows.every((row) => row.cells.length === columns.length && row.cells.every(text))
      );
    }
    case 'series':
      return (
        v.value.points.length <= limits.entries &&
        v.value.points.every((p) => text(p.label) && Number.isFinite(p.value))
      );
    case 'events':
      return (
        v.value.items.length <= limits.entries &&
        v.value.items.every(
          ({ label, start, end }) => text(label) && start && end && timestampDate(start) < timestampDate(end),
        )
      );
  }
}
