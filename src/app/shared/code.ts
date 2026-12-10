import { Component, input, linkedSignal, resource } from '@angular/core';
import { highlight, loadText } from './highlight';

export interface CodeFile {
  /** Pfad unter /code. Der Build kopiert dorthin genau die Dateien, die auch laufen. */
  path: string;
  side: 'Frontend' | 'Backend' | 'Vertrag';
}

/** Zeigt Quelldateien in Reitern. */
@Component({
  selector: 'app-code',
  template: `
    <div class="tabs" role="group" aria-label="Datei">
      @for (file of files(); track file.path) {
        <button type="button" [attr.aria-pressed]="file === current()" (click)="current.set(file)">
          <small>{{ file.side }}</small> {{ name(file) }}
        </button>
      }
    </div>
    @if (code.error()) {
      <p>Die Datei liess sich nicht laden.</p>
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
