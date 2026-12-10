import { JsonPipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiSize, type Data2uiSizes } from '@rhein/syncfusion-data2ui';

/** Nur diese Grössen sind erlaubt. Die Namen kennt auch das Backend. */
const SIZES: Data2uiSizes = {
  klein: { width: 320, height: 240 },
  gross: { width: 560, height: 420 },
};

type Policy = 'locked' | 'presets' | 'free';

@Component({
  selector: 'sample-size',
  imports: [Data2uiCasePanel, JsonPipe],
  template: `
    <fieldset>
      <legend>Was dürfen Assistent und Operator?</legend>
      @for (option of options; track option.value) {
        <label>
          <input type="radio" name="policy" [checked]="policy() === option.value" (change)="policy.set(option.value)" />
          {{ option.text }}
        </label>
      }
    </fieldset>
    <p>
      <button type="button" class="e-btn" (click)="size.set({ width: 420, height: 300 })">Auf 420 × 300 setzen</button>
      <button type="button" class="e-btn" (click)="size.set(null)">div ausfüllen</button>
      <span>Aktuell: {{ size() | json }}</span>
    </p>
    <div class="place">
      <data2ui-case-panel caseId="DEMO-GROESSE" [sizes]="sizes()" [locked]="policy() === 'locked'" [(size)]="size" />
    </div>
  `,
  // Grösser als dieses div wird das Panel nie, egal wer es wünscht. Die Linien zeigen hier nur, wo
  // das div und das Panel enden.
  styles: `
    .place {
      height: 440px;
      outline: 1px dashed currentColor;
    }
    data2ui-case-panel {
      outline: 2px solid rgb(var(--color-sf-primary));
    }
  `,
})
export class SizeSample {
  protected readonly options: { value: Policy; text: string }[] = [
    { value: 'locked', text: 'Nichts, die Grösse ist gesperrt' },
    { value: 'presets', text: 'Nur «klein» und «gross»' },
    { value: 'free', text: 'Jede Grösse innerhalb des div' },
  ];
  protected readonly policy = signal<Policy>('presets');
  protected readonly sizes = computed<Data2uiSizes>(() => (this.policy() === 'free' ? 'free' : SIZES));
  /** Die Web-App kann die Grösse jederzeit lesen und setzen, auch wenn diese gesperrt ist. */
  protected readonly size = signal<Data2uiSize | null>('klein');
}
