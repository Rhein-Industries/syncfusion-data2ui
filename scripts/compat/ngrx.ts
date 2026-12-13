// Compile this host against both supported NgRx versions and the installed library declarations.
import { Component, inject } from '@angular/core';
import { Store, createAction, props } from '@ngrx/store';
import { Data2uiCasePanel, type Data2uiErrorEvent } from '@rhein/syncfusion-data2ui';

const rpcFailed = createAction('[Data2UI] RPC failed', props<{ error: Data2uiErrorEvent }>());

@Component({
  selector: 'app-review',
  imports: [Data2uiCasePanel],
  template: `<data2ui-case-panel caseId="DEMO-2001" [grpcEndpoint]="backend" (data2uiError)="report($event)" />`,
})
export class Review {
  protected readonly backend = 'grpc.example.com';
  private readonly store = inject(Store);

  protected report(error: Data2uiErrorEvent): void {
    this.store.dispatch(rpcFailed({ error }));
  }
}
