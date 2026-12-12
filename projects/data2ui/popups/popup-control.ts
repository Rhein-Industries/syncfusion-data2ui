import { Component } from '@angular/core';
import { ControlComponent, asHtml } from '@rhein/syncfusion-data2ui';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { DialogModule, TooltipModule } from '@syncfusion/ej2-angular-popups';

@Component({
  selector: 'd2-popup-control',
  imports: [ButtonModule, DialogModule, TooltipModule],
  template: `
    @if (variant() === 'Dialog') {
      <button ejs-button type="button" (click)="dialog.show()">{{ control().label }}</button>
      <ejs-dialog #dialog [visible]="false" [showCloseIcon]="true" [isModal]="true" width="min(380px, 90vw)">
        <ng-template #header>{{ control().label }}</ng-template>
        <ng-template #content>{{ read('text') }}</ng-template>
      </ejs-dialog>
    } @else {
      <ejs-tooltip [content]="plain(read('text'))" opensOn="Hover Focus Click">
        <button ejs-button type="button">{{ control().label }}</button>
      </ejs-tooltip>
    }
  `,
})
export class PopupControl extends ControlComponent {
  protected readonly plain = asHtml;
}
