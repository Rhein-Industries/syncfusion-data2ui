import {
  ChangeDetectorRef,
  DestroyRef,
  Directive,
  type DoCheck,
  type EmbeddedViewRef,
  ErrorHandler,
  type OnChanges,
  type SimpleChanges,
  TemplateRef,
  ViewContainerRef,
  afterEveryRender,
  inject,
  input,
} from '@angular/core';

type Fallback = { $implicit: () => void };

/** Checks an embedded view locally so a rendering failure cannot interrupt the rest of the page. */
@Directive({ selector: 'ng-template[d2ErrorBoundary]' })
export class Data2uiErrorBoundary implements OnChanges, DoCheck {
  readonly fallback = input.required<TemplateRef<Fallback> | null>({ alias: 'd2ErrorBoundary' });

  /** A new selection needs a fresh connection and a fresh fallback, even after a rendering failure. */
  readonly d2ResetOn = input<unknown>();

  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly errors = inject(ErrorHandler);
  private view?: EmbeddedViewRef<unknown>;
  private failed = false;
  private checked = false;

  constructor() {
    // A signal inside the detached view can schedule a render without checking its parent.
    afterEveryRender({
      mixedReadWrite: () => {
        if (!this.checked) this.checkView();
      },
      // A parent boundary can check this view later in the same mixedReadWrite phase.
      // Clear the flag only after every boundary has finished that phase.
      read: () => {
        this.checked = false;
      },
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const key = changes['d2ResetOn'];
    if (key && !key.firstChange) this.clear();
  }

  private clear(): void {
    this.container.clear();
    this.view = undefined;
    this.failed = false;
  }

  ngDoCheck(): void {
    this.checked = true;
    this.checkView();
  }

  private checkView(): void {
    if (this.failed) return;

    try {
      if (!this.view) {
        this.view = this.container.createEmbeddedView(this.template);
        this.view.detach();
      }
      this.view.detectChanges();
    } catch (error) {
      this.failed = true;
      this.container.clear();
      this.view = undefined;
      this.errors.handleError(error);
      const fallback = this.fallback();
      if (fallback) this.container.createEmbeddedView(fallback, { $implicit: this.retry });
    }
  }

  private readonly retry = (): void => {
    // A new state can request a retry from an effect in the fallback view. Let that view finish
    // its current check before removing it.
    const key = this.d2ResetOn();
    queueMicrotask(() => {
      if (!this.failed || this.destroyRef.destroyed || this.d2ResetOn() !== key) return;
      this.clear();
      this.changeDetector.markForCheck();
    });
  };
}
