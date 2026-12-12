import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  NgZone,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  isDevMode,
  untracked,
} from '@angular/core';
import { injectTexts } from '@rhein/syncfusion-data2ui/config';
import { PerMinute, injectLimits, latest } from './limits';
import type { Data2uiErrorEvent } from './rpc-errors';
import { type Data2uiSize, type Data2uiSizes, type SizeRequest, dimensions, known, permit, sameSize } from './size';

/**
 * The frame around Data2UI. Its size never depends on the content: it fills its element or has the
 * size that the web app sets or allows. What does not fit scrolls inside it.
 */
@Directive({ host: { class: 'd2-frame', '[class.d2-free]': 'resizable()' } })
export class Data2uiFrame {
  /** A new visible connection problem or a failed save. */
  readonly data2uiError = output<Data2uiErrorEvent>();

  /**
   * Sizes that the assistant and the operator may choose. The default is none. The operator chooses
   * named sizes with buttons. With `'free'`, the operator drags the corner with the mouse; keyboard and
   * touch need named sizes, or your own controls that set `size`.
   */
  readonly sizes = input<Data2uiSizes | null>(null);
  /** Locks the size for the assistant and the operator, even if there are allowed sizes. */
  readonly locked = input(false, { transform: booleanAttribute });
  /**
   * The current size. The web app can read and set it at any time, even when `locked` is set.
   */
  readonly size = model<Data2uiSize | null>(null);

  /** Counts the operator's inputs in this panel. */
  readonly inputs = new PerMinute();
  /** Counts how often crashed parts start again by themselves. */
  readonly retries = new PerMinute();
  readonly resizable = computed(() => !this.locked() && this.sizes() === 'free');

  private readonly current = computed(() => dimensions(this.size(), this.sizes()));
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly requests = latest<SizeRequest>(
    (request) => this.grant(request),
    injectLimits().sizeChangesPerMinute / 60,
  );
  private chosenByOperator = false;
  /** The last size that the frame itself has set. Any other size comes from the web app. */
  private own: Data2uiSize | null | undefined;
  private sizesBefore: Data2uiSizes | null | undefined;

  constructor() {
    const zone = inject(NgZone);
    const document = inject(DOCUMENT);
    inject(DestroyRef).onDestroy(() => this.requests.cancel());

    effect(() => this.adopt(this.sizes()));
    effect(() => this.paint());
    effect(() => {
      // If the web app itself sets a size, that size applies. Neither an earlier choice nor a waiting
      // size request takes precedence.
      if (this.size() === this.own) return;
      // From then on, a size equal to the frame's own last one also counts as set by the web app.
      this.own = undefined;
      this.chosenByOperator = false;
      this.requests.cancel();
    });
    effect((onCleanup) => {
      // While the corner is dragged, the browser changes only the element. At the end, the result
      // becomes the new size.
      if (!this.resizable()) return;
      const sync = () => this.dragged();
      zone.runOutsideAngular(() => document.addEventListener('pointerup', sync));
      onCleanup(() => document.removeEventListener('pointerup', sync));
    });
  }

  /** Size request of the assistant. Counts when it arrives; the operator's choice takes precedence. */
  request(request: SizeRequest): void {
    // A newer size request that changes nothing or is not allowed also displaces an older one that is
    // still waiting.
    if (this.wanted(request)) this.requests.push(request);
    else this.requests.cancel();
  }

  /** An old assessment must not resize a new one. Preserve the operator's choice. */
  cancelPendingSize(): void {
    this.requests.cancel();
  }

  /** The operator's choice. Applies until another case appears or the web app sets a size. */
  choose(request: SizeRequest): void {
    const size = permit(request, this.sizes(), this.locked());
    if (!size) return;
    this.requests.cancel();
    this.set(size);
    this.chosenByOperator = true;
  }

  /** Another case: the operator's choice was for the previous one. */
  newCase(): void {
    this.chosenByOperator = false;
    this.requests.cancel();
  }

  private wanted(request: SizeRequest): Data2uiSize | null {
    if (this.chosenByOperator) return null;
    const size = permit(request, untracked(this.sizes), untracked(this.locked));
    return size && !sameSize(size, untracked(this.size)) ? size : null;
  }

  /** Time can pass between a size request and this call. So the request is checked again here. */
  private grant(request: SizeRequest): void {
    const size = this.wanted(request);
    if (size) this.set(size);
  }

  private set(size: Data2uiSize | null): void {
    this.own = size;
    this.size.set(size);
  }

  /** If the chosen name no longer exists, the dimensions stay, provided that free sizes are allowed. */
  private adopt(sizes: Data2uiSizes | null): void {
    const before = this.sizesBefore;
    this.sizesBefore = sizes;
    const size = untracked(this.size);
    if (typeof size !== 'string' || !known(before, size) || known(sizes, size)) return;
    this.set(sizes === 'free' ? dimensions(size, before) : null);
  }

  private dragged(): void {
    const { width, height } = this.element.style;
    const now = { width: parseFloat(width) || undefined, height: parseFloat(height) || undefined };
    const shown = this.current();
    if (now.width !== shown.width || now.height !== shown.height) this.choose(now);
    // Even if the value stays the same, for example at the smallest size, the element has to show again
    // what applies.
    this.paint();
  }

  private paint(): void {
    const size = this.size();
    if (isDevMode() && typeof size === 'string' && !known(this.sizes(), size)) {
      console.warn(`Data2UI: The size "${size}" is not in [sizes]. The panel fills its element.`);
    }
    const { width, height } = this.current();
    this.element.style.width = width ? `${width}px` : '';
    this.element.style.height = height ? `${height}px` : '';
  }
}

/** The named sizes as buttons for the operator. Appears only if there is something to choose. */
@Component({
  selector: 'd2-size-switch',
  template: `
    @if (names().length > 1) {
      <div class="d2-sizes" role="group" [attr.aria-label]="label">
        @for (name of names(); track name) {
          <button
            type="button"
            class="e-btn e-small e-flat"
            [class.e-primary]="frame.size() === name"
            [attr.aria-pressed]="frame.size() === name"
            (click)="frame.choose({ name })"
          >
            {{ name }}
          </button>
        }
      </div>
    }
  `,
})
export class SizeSwitch {
  protected readonly frame = inject(Data2uiFrame);
  protected readonly label = injectTexts().size;
  protected readonly names = computed(() => {
    const sizes = this.frame.sizes();
    return !sizes || sizes === 'free' || this.frame.locked() ? [] : Object.keys(sizes);
  });
}
