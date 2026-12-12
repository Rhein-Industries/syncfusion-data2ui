import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  type Type,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
} from '@angular/core';
import { create } from '@bufbuild/protobuf';
import { MessageModule } from '@syncfusion/ej2-angular-notifications';
import { Broken } from './broken';
import { DATA2UI_CONFIG, injectTexts } from '@rhein/syncfusion-data2ui/config';
import { Data2uiErrorBoundary } from './error-boundary';
import { Data2uiFrame } from './frame';
import {
  type CaseView,
  type Section,
  SectionSchema,
  SubmitInputRequestSchema,
} from './gen/rhein/data2ui/v1/data2ui_pb';
import { CHRONOLOGICAL, type Kind, arrange, keepUnchanged } from './kinds';
import { injectLimits, shorten, throttled } from './limits';
import { inputProblemOf, statusOf } from './rpc-errors';
import { COMPONENTS } from './registry';
import { InputFailedError, SEND_INPUT, type SectionInput, type SendInput, TooManyInputsError } from './section';
import { TimePipe } from './time-pipe';

/** The sections of a case. If one crashes, the others stay. */
@Component({
  selector: 'd2-case-content',
  imports: [Broken, Data2uiErrorBoundary, MessageModule, NgComponentOutlet, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown(); as view) {
      @if (view.outdated) {
        <ejs-message severity="Warning">
          <ng-template #content>{{ texts.outdated }}</ng-template>
        </ejs-message>
      }
      @for (section of sections(); track section.id) {
        <section class="e-card d2-section" [attr.data-kind]="section.content.case">
          <div class="d2-title" role="heading" [attr.aria-level]="design.headingLevel ?? 3">
            {{ title(section) }}
          </div>
          <ng-template [d2ErrorBoundary]="brokenSection">
            <ng-container
              *ngComponentOutlet="
                component(section.content.case);
                inputs: { sectionId: section.id, data: section.content.value };
                injector: injector
              "
            />
          </ng-template>
          <ng-template #brokenSection let-retry>
            <d2-broken part="section" [data]="section" (retry)="retry()" />
          </ng-template>
        </section>
      } @empty {
        <p class="d2-note">{{ texts.empty }}</p>
      }
      @if (shortened()) {
        <p class="d2-note">{{ texts.shortened }}</p>
      }
      @if (arranged().unknown) {
        <p class="d2-note">{{ texts.unknown }}</p>
      }
      @if (view.assessedAt) {
        <p class="d2-note">{{ texts.assessedAt(view.assessedAt | d2Time) }}</p>
      }
    }
  `,
  host: { class: 'd2-view' },
})
export class CaseContent {
  readonly view = input.required<CaseView>();
  readonly send = input.required<SendInput>();

  protected readonly design = inject(DATA2UI_CONFIG).design ?? {};
  protected readonly texts = injectTexts();
  private readonly limits = injectLimits();
  private readonly frame = inject(Data2uiFrame);
  private readonly destroyed = inject(DestroyRef);

  protected readonly shown = throttled(this.view, this.limits.redrawsPerSecond);
  /** Select and order first, then limit. This way only what appears counts. */
  protected readonly arranged = computed(() => arrange(this.shown()?.sections ?? [], this.design.sections));
  private readonly short = computed(() =>
    this.arranged()
      .visible.slice(0, this.limits.sections)
      .map((section) => shorten(SectionSchema, section, this.limits, CHRONOLOGICAL.includes(section.content.case!))),
  );
  protected readonly shortened = computed(() => {
    const { visible } = this.arranged();
    return visible.length > this.limits.sections || this.short().some((section, i) => section !== visible[i]);
  });
  protected readonly sections = linkedSignal<Section[], Section[]>({
    source: this.short,
    computation: (next, previous) => keepUnchanged(previous?.value ?? [], next),
  });

  private readonly limitedSend = async (id: string, value: SectionInput): Promise<void> => {
    const caseId = this.view().caseId;
    try {
      if (!this.frame.inputs.take(this.limits.inputsPerMinute)) throw new TooManyInputsError();
      // The web app gets complete messages, even if a section leaves fields out.
      const { input } = create(SubmitInputRequestSchema, { input: value });
      if (input.case) await this.send()(id, input);
    } catch (cause) {
      if (!this.destroyed.destroyed) {
        this.frame.data2uiError.emit({
          operation: 'SubmitInput',
          caseId,
          sectionId: id,
          problem: inputProblemOf(cause),
          statusCode: statusOf(cause),
          willRetry: false,
        });
      }
      const { tooManyInputs, notSaved } = this.texts;
      throw new InputFailedError(cause instanceof TooManyInputsError ? tooManyInputs : notSaved, { cause });
    }
  };
  protected readonly injector = Injector.create({
    parent: inject(Injector),
    providers: [{ provide: SEND_INPUT, useValue: this.limitedSend }],
  });

  constructor() {
    // Every state repeats the size request. Only a new one counts.
    const request = computed(() => this.shown()?.size, {
      equal: (a, b) => a?.name === b?.name && a?.width === b?.width && a?.height === b?.height,
    });
    effect((onCleanup) => {
      const size = request();
      if (!size) return;
      untracked(() => this.frame.request(size));
      onCleanup(() => this.frame.cancelPendingSize());
    });
  }

  protected title({ content }: Section): string {
    const label =
      content.case === 'control' && content.value.label.trim()
        ? content.value.label.slice(0, this.limits.characters)
        : this.texts.titles[content.case!];
    return this.design.titles?.[content.case!] ?? label;
  }
  protected component(kind: Kind | undefined): Type<unknown> {
    if (kind === 'control') return COMPONENTS.control;
    return this.design.components?.[kind!] ?? COMPONENTS[kind!];
  }
}
