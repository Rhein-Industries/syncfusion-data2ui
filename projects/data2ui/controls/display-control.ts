import { Component } from '@angular/core';
import { asHtml, ControlComponent } from '@rhein/syncfusion-data2ui';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { MessageModule, SkeletonModule, ToastModule } from '@syncfusion/ej2-angular-notifications';

@Component({
  selector: 'd2-display-control',
  imports: [ButtonModule, MessageModule, SkeletonModule, ToastModule],
  template: `
    @switch (variant()) {
      @case ('Message') {
        <ejs-message severity="Info"
          ><ng-template #content>{{ read('text') }}</ng-template></ejs-message
        >
      }
      @case ('Skeleton') {
        <p role="status">{{ read('text') }}</p>
        <ejs-skeleton shape="Rectangle" width="100%" height="48px" />
      }
      @case ('Toast') {
        <button ejs-button type="button" (click)="toast.show()">{{ control().label }}</button>
        <ejs-toast #toast [showCloseButton]="true" [timeOut]="5000" [content]="toastText(read('text'))" />
      }
      @case ('Badge') {
        <span class="e-badge e-badge-info">{{ read('text') }}</span>
      }
      @case ('Card') {
        <div class="e-card-content">{{ read('text') }}</div>
      }
    }
  `,
})
export class DisplayControl extends ControlComponent {
  protected toastText(text: string) {
    // A fixed wrapper keeps this string out of Syncfusion's selector resolution.
    return '<span>' + asHtml(text) + '</span>';
  }
}
