import { DestroyRef, type Signal, effect, inject, signal } from '@angular/core';
import { type DescField, type DescMessage, ScalarType } from '@bufbuild/protobuf';
import { DATA2UI_CONFIG, type Data2uiLimits, resolveLimits } from '@rhein/syncfusion-data2ui/config';
import { ControlSchema, FeedbackSchema } from './gen/rhein/data2ui/v1/data2ui_pb';

export const injectLimits = (): Data2uiLimits => resolveLimits(inject(DATA2UI_CONFIG).limits);

/**
 * Passes values on at most as often as allowed: the first one at once, after that always the newest.
 * Values in between are dropped, the last one never is.
 */
export function latest<T>(deliver: (value: T) => void, perSecond: number): { push(value: T): void; cancel(): void } {
  const interval = 1_000 / perSecond;
  let last = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: { value: T } | undefined;
  const send = () => {
    timer = undefined;
    if (!waiting) return;
    const { value } = waiting;
    waiting = undefined;
    last = performance.now();
    deliver(value);
  };
  return {
    push(value) {
      waiting = { value };
      if (timer !== undefined) return;
      const wait = last + interval - performance.now();
      if (wait <= 0) send();
      else timer = setTimeout(send, wait);
    },
    cancel() {
      clearTimeout(timer);
      timer = undefined;
      waiting = undefined;
    },
  };
}

/** Follows `source`, but at most as often as allowed. */
export function throttled<T>(source: () => T, perSecond: number): Signal<T | undefined> {
  const shown = signal<T | undefined>(undefined);
  const gate = latest<T>((value) => shown.set(value), perSecond);
  effect(() => gate.push(source()));
  inject(DestroyRef).onDestroy(() => gate.cancel());
  return shown.asReadonly();
}

/** Counts events. `take` allows at most `max` of them in any period of one minute. */
export class PerMinute {
  private times: number[] = [];

  take(max: number, now = performance.now()): boolean {
    this.times = this.times.filter((time) => now - time < 60_000);
    if (this.times.length >= max) return false;
    this.times.push(now);
    return true;
  }
}

type Cut = Pick<Data2uiLimits, 'entries' | 'characters'>;

/**
 * Shortens the lists and texts of a message, including nested ones. IDs stay complete. If there is
 * nothing to shorten, the same object comes back. The original stays unchanged.
 */
export function shorten<T extends object>(schema: DescMessage, message: T, cut: Cut, keepNewest = false): T {
  const source = message as Record<string, unknown>;
  let copy: Record<string, unknown> | undefined;
  const put = (name: string, value: unknown) => {
    copy ??= Object.assign(Object.create(Object.getPrototypeOf(message)), message) as Record<string, unknown>;
    copy[name] = value;
  };
  for (const field of schema.fields) {
    if (field.oneof) continue;
    const value = source[field.localName];
    const short = shortenField(field, value, cut, keepNewest);
    if (short !== value) put(field.localName, short);
  }
  for (const oneof of schema.oneofs) {
    const chosen = source[oneof.localName] as { case?: string; value?: unknown } | undefined;
    const field = oneof.fields.find(({ localName }) => localName === chosen?.case);
    if (!field || !chosen) continue;
    const short = shortenField(field, chosen.value, cut, keepNewest);
    if (short !== chosen.value) put(oneof.localName, { case: chosen.case, value: short });
  }
  return (copy as T | undefined) ?? message;
}

/** In the contract, IDs are named `id` or end in `_id`. */
const isId = ({ name }: DescField) => name === 'id' || name.endsWith('_id');
// Feedback is editable. A display ellipsis must never become the next saved comment.
const isText = (field: DescField) =>
  field.scalar === ScalarType.STRING && !isId(field) && field !== FeedbackSchema.field.comment;
const cutText = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

function shortenField(field: DescField, value: unknown, cut: Cut, keepNewest: boolean): unknown {
  if (value === undefined || value === null) return value;
  switch (field.fieldKind) {
    case 'scalar':
      return isText(field) ? cutText(value as string, cut.characters) : value;
    case 'message':
      // ControlSection checks the complete value and options before loading a renderer.
      return field.message === ControlSchema || field.message.typeName.startsWith('google.protobuf.')
        ? value
        : shorten(field.message, value as object, cut, keepNewest);
    case 'list': {
      const all = value as unknown[];
      const kept = all.length <= cut.entries ? all : keepNewest ? all.slice(-cut.entries) : all.slice(0, cut.entries);
      const short = kept.map((entry) =>
        field.listKind === 'message'
          ? shorten(field.message, entry as object, cut, keepNewest)
          : isText(field)
            ? cutText(entry as string, cut.characters)
            : entry,
      );
      return kept === all && short.every((entry, i) => entry === all[i]) ? all : short;
    }
    default:
      return value;
  }
}
