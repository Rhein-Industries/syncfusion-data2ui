import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject, linkedSignal, resource } from '@angular/core';
import { create, equals } from '@bufbuild/protobuf';
import { DATA2UI_CONFIG, injectTexts } from '@rhein/syncfusion-data2ui/config';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import type { ControlEdit } from '../control-component';
import { registered, validControl } from '../control-validation';
import { type Control, ControlSchema, type ControlData, ControlDataSchema } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits } from '../limits';
import { SEND_INPUT, SectionComponent, failureText } from '../section';

type Status = 'idle' | 'sending' | 'saved' | { failure: string };

@Component({
  selector: 'd2-control',
  imports: [NgComponentOutlet, ButtonModule],
  template: `
    @if (!requested()) {
      <p class="d2-note" role="status">{{ texts.controlUnavailable }}</p>
    } @else if (!renderer()) {
      <p class="d2-error" role="alert">{{ texts.invalidControl }}</p>
    } @else if (component.error()) {
      <p class="d2-error" role="alert">{{ texts.sectionBroken }}</p>
      <button ejs-button type="button" (click)="component.reload()">{{ texts.retry }}</button>
    } @else if (component.value(); as type) {
      <div class="d2-control" [attr.data-component]="renderer()!.name">
        <ng-container *ngComponentOutlet="type; inputs: inputs()" />
      </div>
      @if (editable()) {
        <div class="d2-actions" [class.d2-auto-save]="autoSave()" [attr.aria-busy]="status() === 'sending'">
          @if (!autoSave() || failure()) {
            <button
              ejs-button
              type="button"
              [isPrimary]="true"
              [attr.aria-label]="(autoSave() ? texts.retry : texts.send) + ' ' + data().label"
              [attr.disabled]="canSend() ? null : ''"
              (click)="submit()"
            >
              {{ autoSave() ? texts.retry : texts.send }}
            </button>
          }
          <span role="status">
            @if (invalid()) {
              <span class="d2-error">{{ texts.invalidValue }}</span>
            } @else if (failure(); as message) {
              <span class="d2-error">{{ message }}</span>
            } @else if (status() === 'saved') {
              <span class="d2-note">{{ texts.saved }}</span>
            }
          </span>
        </div>
      }
    } @else {
      <p class="d2-note" role="status">{{ texts.loading }}</p>
    }
  `,
})
export class ControlSection extends SectionComponent<Control> {
  private readonly controls = inject(DATA2UI_CONFIG).controls;
  private readonly limits = injectLimits();
  private readonly send = inject(SEND_INPUT);
  protected readonly texts = injectTexts();
  // SubmitInput can complete before the throttled WatchCase update arrives. Apply the saved
  // value once and keep a subsequent draft when that exact state arrives over the stream.
  private readonly field = linkedSignal(() => this.data(), {
    equal: (a, b) => equals(ControlSchema, a, b),
  });
  protected readonly requested = computed(() => {
    const registry = typeof this.controls === 'function' ? this.controls() : this.controls;
    return registered(registry, this.field().component);
  });
  protected readonly renderer = computed(() => {
    const requested = this.requested();
    const field = this.field();
    return requested && validControl(requested, field, field.data, this.limits) ? requested : undefined;
  });
  protected readonly component = resource({
    params: () => this.renderer(),
    loader: ({ params }) => params.load(),
  });
  protected readonly editable = computed(() => !!this.renderer()?.editable && this.field().editable);
  protected readonly autoSave = computed(() => this.renderer()?.autoSave === true);
  // Changing the section, its data or the allowed renderer invalidates an earlier edit.
  private readonly source = computed(() => ({ field: this.field(), renderer: this.renderer() }));
  private readonly draft = linkedSignal<ControlData | null | undefined>(() => {
    this.source();
    return undefined;
  });
  protected readonly status = linkedSignal<ReturnType<typeof this.source>, Status>({
    source: this.source,
    computation: (_, previous) => (previous?.value === 'sending' ? 'sending' : 'idle'),
  });
  protected readonly failure = computed(() => {
    const status = this.status();
    return typeof status === 'object' ? status.failure : null;
  });
  protected readonly invalid = computed(() => {
    const draft = this.draft();
    const renderer = this.renderer();
    return draft !== undefined && (!draft || !renderer || !validControl(renderer, this.field(), draft, this.limits));
  });
  protected readonly canSend = computed(() => {
    const draft = this.draft();
    return (
      this.editable() &&
      this.status() !== 'sending' &&
      !!draft &&
      !this.invalid() &&
      !equals(ControlDataSchema, this.field().data!, draft)
    );
  });
  protected readonly inputs = computed(() => {
    const source = this.source();
    return {
      control: source.field,
      variant: source.renderer?.name,
      disabled: !this.editable() || this.status() === 'sending',
      edit: (value: ControlEdit | null) => {
        if (source !== this.source() || !this.editable() || this.status() === 'sending') return;
        const draft = value ? create(ControlDataSchema, { value }) : null;
        const previous = this.draft() === undefined ? source.field.data : this.draft();
        if (draft && previous && equals(ControlDataSchema, previous, draft)) return;
        this.draft.set(draft);
        this.status.set('idle');
        if (this.autoSave()) void this.submit();
      },
    };
  });

  protected async submit(): Promise<void> {
    if (!this.canSend()) return;
    const source = this.source();
    const data = this.draft()!;
    this.status.set('sending');
    try {
      await this.send(this.sectionId(), { case: 'control', value: { component: source.field.component, data } });
      if (source.field === this.field()) this.field.set({ ...source.field, data });
      this.draft.set(undefined);
      const current = this.field().data;
      this.status.set(current && equals(ControlDataSchema, current, data) ? 'saved' : 'idle');
    } catch (error) {
      this.status.set(source === this.source() ? { failure: failureText(error) } : 'idle');
    }
  }
}
