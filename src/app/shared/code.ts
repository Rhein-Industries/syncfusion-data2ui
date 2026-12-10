import { Component, input, linkedSignal, resource } from '@angular/core';
import { highlight, loadText } from './highlight';

export interface CodeFile {
  /** Path under /code. The build copies the source files of the running demo there. */
  path: string;
  side: 'Frontend' | 'Backend' | 'Contract';
}

/** Shows source files in tabs. */
@Component({
  selector: 'app-code',
  template: `
    <div class="tabs" role="group" aria-label="File">
      @for (file of files(); track file.path) {
        <button type="button" [attr.aria-pressed]="file === current()" (click)="current.set(file)">
          <small>{{ file.side }}</small> {{ name(file) }}
        </button>
      }
    </div>
    @if (code.error()) {
      <p>The file could not be loaded.</p>
    } @else {
      <pre tabindex="0" [attr.aria-label]="name(current())"><code [innerHTML]="code.value()"></code></pre>
    }
  `,
})
export class Code {
  readonly files = input.required<CodeFile[]>();
  protected readonly current = linkedSignal(() => this.files()[0]);

  protected readonly code = resource({
    params: () => this.current().path,
    loader: async ({ params: path, abortSignal }) =>
      highlight(await loadText(`code/${path}`, abortSignal), path.split('.').at(-1)),
  });

  protected name(file: CodeFile): string {
    return file.path.split('/').at(-1)!;
  }
}
