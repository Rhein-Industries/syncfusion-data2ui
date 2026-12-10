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
  isDevMode,
  untracked,
} from '@angular/core';
import { PerMinute, injectLimits, latest } from './limits';
import { type Data2uiSize, type Data2uiSizes, type Wish, dimensions, known, permit, sameSize } from './size';

/**
 * Der Rahmen um Data2UI. Seine Grösse hängt nie vom Inhalt ab: Er füllt sein Element aus oder hat
 * die Grösse, die die Web-App setzt oder erlaubt. Was nicht hineinpasst, scrollt darin.
 */
@Directive({ host: { class: 'd2-frame', '[class.d2-free]': 'resizable()' } })
export class Data2uiFrame {
  /**
   * Grössen, die der Assistent und der Operator wählen dürfen. Ohne Angabe keine. Feste Grössen wählt
   * der Operator über Schaltflächen. Bei `'free'` zieht er mit der Maus an der Ecke; für Tastatur und
   * Touch braucht es feste Grössen oder eigene Bedienelemente, die `size` setzen.
   */
  readonly sizes = input<Data2uiSizes | null>(null);
  /** Sperrt die Grösse für Assistent und Operator, auch wenn es erlaubte Grössen gibt. */
  readonly locked = input(false, { transform: booleanAttribute });
  /**
   * Die aktuelle Grösse. Die Web-App kann sie jederzeit lesen und setzen, auch bei `locked`.
   */
  readonly size = model<Data2uiSize | null>(null);

  /** Zählt die Eingaben des Operators in diesem Panel. */
  readonly inputs = new PerMinute();
  /** Zählt, wie oft abgestürzte Teile von selbst neu beginnen. */
  readonly retries = new PerMinute();
  readonly resizable = computed(() => !this.locked() && this.sizes() === 'free');

  private readonly current = computed(() => dimensions(this.size(), this.sizes()));
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly wishes = latest<Wish>((wish) => this.grant(wish), injectLimits().sizeChangesPerMinute / 60);
  private chosenByOperator = false;
  /** Die letzte Grösse, die der Rahmen selbst gesetzt hat. Jede andere stammt von der Web-App. */
  private own: Data2uiSize | null | undefined;
  private sizesBefore: Data2uiSizes | null | undefined;

  constructor() {
    const zone = inject(NgZone);
    const document = inject(DOCUMENT);
    inject(DestroyRef).onDestroy(() => this.wishes.cancel());

    effect(() => this.adopt(this.sizes()));
    effect(() => this.paint());
    effect(() => {
      // Setzt die Web-App selbst eine Grösse, gilt sie: weder eine frühere Wahl noch ein wartender
      // Wunsch geht vor.
      if (this.size() === this.own) return;
      // Danach gilt auch eine Grösse als von der Web-App gesetzt, die der letzten eigenen gleicht.
      this.own = undefined;
      this.chosenByOperator = false;
      this.wishes.cancel();
    });
    effect((onCleanup) => {
      // Der Browser ändert beim Ziehen an der Ecke nur das Element. Am Ende wird daraus die neue Grösse.
      if (!this.resizable()) return;
      const sync = () => this.dragged();
      zone.runOutsideAngular(() => document.addEventListener('pointerup', sync));
      onCleanup(() => document.removeEventListener('pointerup', sync));
    });
  }

  /** Wunsch des Assistenten. Zählt, wenn er eintrifft; die Wahl des Operators geht vor. */
  wish(wish: Wish): void {
    // Ein neuerer Wunsch, der nichts ändert oder nicht gilt, verdrängt auch einen älteren, der noch wartet.
    if (this.wanted(wish)) this.wishes.push(wish);
    else this.wishes.cancel();
  }

  /** Wahl des Operators. Gilt, bis ein anderer Case erscheint oder die Web-App eine Grösse setzt. */
  choose(wish: Wish): void {
    const size = permit(wish, this.sizes(), this.locked());
    if (!size) return;
    this.wishes.cancel();
    this.set(size);
    this.chosenByOperator = true;
  }

  /** Ein anderer Case: Die Wahl des Operators galt dem vorigen. */
  newCase(): void {
    this.chosenByOperator = false;
    this.wishes.cancel();
  }

  private wanted(wish: Wish): Data2uiSize | null {
    if (this.chosenByOperator) return null;
    const size = permit(wish, untracked(this.sizes), untracked(this.locked));
    return size && !sameSize(size, untracked(this.size)) ? size : null;
  }

  /** Zwischen Wunsch und Erfüllung kann Zeit liegen. Darum wird hier nochmals geprüft. */
  private grant(wish: Wish): void {
    const size = this.wanted(wish);
    if (size) this.set(size);
  }

  private set(size: Data2uiSize | null): void {
    this.own = size;
    this.size.set(size);
  }

  /** Gibt es den gewählten Namen nicht mehr, bleibt die Fläche, wo das erlaubt ist. */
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
    // Auch wenn der Wert gleich bleibt, etwa an der kleinsten Grösse: Das Element zeigt wieder, was gilt.
    this.paint();
  }

  private paint(): void {
    const size = this.size();
    if (isDevMode() && typeof size === 'string' && !known(this.sizes(), size)) {
      console.warn(`Data2UI: Die Grösse «${size}» steht nicht in [sizes]. Das Panel füllt sein Element aus.`);
    }
    const { width, height } = this.current();
    this.element.style.width = width ? `${width}px` : '';
    this.element.style.height = height ? `${height}px` : '';
  }
}

/** Auswahl für den Operator. Erscheint nur, wenn es etwas zu wählen gibt. */
@Component({
  selector: 'd2-size-switch',
  template: `
    @if (names().length > 1) {
      <div class="d2-sizes" role="group" aria-label="Grösse">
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
  protected readonly names = computed(() => {
    const sizes = this.frame.sizes();
    return !sizes || sizes === 'free' || this.frame.locked() ? [] : Object.keys(sizes);
  });
}
