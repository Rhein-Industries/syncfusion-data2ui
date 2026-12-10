import { JsonPipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiSize, type Data2uiSizes } from '@rhein/syncfusion-data2ui';

/** Only these sizes are allowed. The backend knows the names too. */
const SIZES: Data2uiSizes = {
  small: { width: 320, height: 240 },
  large: { width: 560, height: 420 },
};

type Policy = 'locked' | 'presets' | 'free';

@Component({
  selector: 'sample-size',
  imports: [Data2uiCasePanel, JsonPipe],
  template: `
    <fieldset>
      <legend>What may the assistant and the operator choose?</legend>
      @for (option of options; track option.value) {
        <label>
          <input type="radio" name="policy" [checked]="policy() === option.value" (change)="policy.set(option.value)" />
          {{ option.text }}
        </label>
      }
    </fieldset>
    <p>
      <button type="button" class="e-btn" (click)="size.set({ width: 420, height: 300 })">Set to 420 × 300</button>
      <button type="button" class="e-btn" (click)="size.set(null)">Fill the div</button>
      <span>Current: {{ size() | json }}</span>
    </p>
    <div class="place">
      <data2ui-case-panel caseId="DEMO-SIZE" [sizes]="sizes()" [locked]="policy() === 'locked'" [(size)]="size" />
    </div>
  `,
  // The panel never gets larger than this div, no matter who requests it. The lines only show where
  // the div and the panel end.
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
    { value: 'locked', text: 'Nothing, the size is locked' },
    { value: 'presets', text: 'Only "small" and "large"' },
    { value: 'free', text: 'Any size within the div' },
  ];
  protected readonly policy = signal<Policy>('presets');
  protected readonly sizes = computed<Data2uiSizes>(() => (this.policy() === 'free' ? 'free' : SIZES));
  /** The web app can read and set the size at any time, even if it is locked. */
  protected readonly size = signal<Data2uiSize | null>('small');
}
