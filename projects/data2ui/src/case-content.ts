import { NgComponentOutlet } from '@angular/common';
import {
  Component,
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
import { DATA2UI_CONFIG } from './config';
import { Data2uiFrame } from './frame';
import {
  type CaseView,
  type Section,
  SectionSchema,
  SubmitInputRequestSchema,
} from './gen/rhein/data2ui/v1/data2ui_pb';
import { CHRONOLOGICAL, type Kind, TITLES, arrange, keepUnchanged } from './kinds';
import { injectLimits, shorten, throttled } from './limits';
import { COMPONENTS } from './registry';
import { SEND_INPUT, type SectionInput, type SendInput, TooManyInputsError } from './section';
import { TimePipe } from './time-pipe';

/** Die Abschnitte eines Case. Stürzt einer ab, bleiben die anderen stehen. */
@Component({
  selector: 'd2-case-content',
  imports: [Broken, MessageModule, NgComponentOutlet, TimePipe],
  template: `
    @if (shown(); as view) {
      @if (view.outdated) {
        <ejs-message severity="Warning">
          <ng-template #content>Der Case hat sich geändert. Eine neue Auswertung folgt.</ng-template>
        </ejs-message>
      }
      @for (section of sections(); track section.id) {
        <section class="e-card d2-section" [attr.data-kind]="section.content.case">
          <div class="d2-title" role="heading" [attr.aria-level]="design.headingLevel ?? 3">
            {{ title(section.content.case) }}
          </div>
          @boundary {
            <ng-container
              *ngComponentOutlet="
                component(section.content.case);
                inputs: { sectionId: section.id, data: section.content.value };
                injector: injector
              "
            />
          } @error {
            <d2-broken text="Dieser Teil lässt sich nicht anzeigen." [data]="section" (retry)="$reset()" />
          }
        </section>
      } @empty {
        <p class="d2-note">Zu diesem Case gibt es noch keine Auswertung.</p>
      }
      @if (shortened()) {
        <p class="d2-note">Sehr lange Inhalte sind gekürzt.</p>
      }
      @if (arranged().unknown) {
        <p class="d2-note">Weitere Inhalte sind erst nach einem Update sichtbar.</p>
      }
      @if (view.assessedAt) {
        <p class="d2-note">Ausgewertet {{ view.assessedAt | d2Time }}</p>
      }
    }
  `,
  host: { class: 'd2-view' },
})
export class CaseContent {
  readonly view = input.required<CaseView>();
  readonly send = input.required<SendInput>();

  protected readonly design = inject(DATA2UI_CONFIG).design ?? {};
  private readonly limits = injectLimits();
  private readonly frame = inject(Data2uiFrame);

  protected readonly shown = throttled(this.view, this.limits.redrawsPerSecond);
  /** Erst auswählen und ordnen, dann begrenzen: So zählt nur, was auch erscheint. */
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
    if (!this.frame.inputs.take(this.limits.inputsPerMinute)) throw new TooManyInputsError();
    // Die Web-App bekommt vollständige Nachrichten, auch wenn ein Abschnitt Felder weglässt.
    const { input } = create(SubmitInputRequestSchema, { input: value });
    if (input.case) await this.send()(id, input);
  };
  protected readonly injector = Injector.create({
    parent: inject(Injector),
    providers: [{ provide: SEND_INPUT, useValue: this.limitedSend }],
  });

  constructor() {
    // Jeder Stand wiederholt den Wunsch. Nur ein neuer zählt.
    const wish = computed(() => this.shown()?.size, {
      equal: (a, b) => a?.name === b?.name && a?.width === b?.width && a?.height === b?.height,
    });
    effect(() => {
      const size = wish();
      if (size) untracked(() => this.frame.wish(size));
    });
  }

  protected title(kind: Kind | undefined): string {
    return this.design.titles?.[kind!] ?? TITLES[kind!];
  }
  protected component(kind: Kind | undefined): Type<unknown> {
    return this.design.components?.[kind!] ?? COMPONENTS[kind!];
  }
}
