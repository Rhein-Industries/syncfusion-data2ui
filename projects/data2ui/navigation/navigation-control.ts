import { Component, computed, linkedSignal } from '@angular/core';
import { ControlComponent, asHtml } from '@rhein/syncfusion-data2ui';
import {
  AccordionModule,
  AppBarModule,
  CarouselModule,
  ContextMenuModule,
  MenuModule,
  BreadcrumbModule,
  StepperModule,
  TabModule,
  ToolbarModule,
  TreeViewModule,
} from '@syncfusion/ej2-angular-navigations';

let toolbarId = 0;

@Component({
  selector: 'd2-navigation-control',
  imports: [
    AccordionModule,
    AppBarModule,
    CarouselModule,
    ContextMenuModule,
    MenuModule,
    BreadcrumbModule,
    StepperModule,
    TabModule,
    ToolbarModule,
    TreeViewModule,
  ],
  template: `
    @switch (variant()) {
      @case ('Accordion') {
        <ejs-accordion expandMode="Single" [items]="panels()" [expandedIndices]="[selected()]" />
      }
      @case ('Tab') {
        <ejs-tab [selectedItem]="selected()">
          <e-tabitems>
            @for (item of control().options; track item.id) {
              <e-tabitem [header]="headers()[$index]">
                <ng-template #content>{{ item.description }}</ng-template>
              </e-tabitem>
            }
          </e-tabitems>
        </ejs-tab>
      }
      @case ('AppBar') {
        <ejs-appbar mode="Dense">{{ read('text') }}</ejs-appbar>
      }
      @case ('Carousel') {
        <ejs-carousel [autoPlay]="false" [selectedIndex]="selected()" height="154px" [dataSource]="control().options">
          <ng-template #itemTemplate let-item>
            <div class="slide">
              <strong>{{ item.label }}</strong>
              <p>{{ item.description }}</p>
            </div>
          </ng-template>
        </ejs-carousel>
      }
      @case ('Menu') {
        <ejs-menu [items]="menuItems()" (select)="choose($event.item.id)" />
        <p>{{ control().options[activeTool()].description }}</p>
      }
      @case ('ContextMenu') {
        <button
          #trigger
          class="e-btn"
          type="button"
          [id]="toolPrefix"
          aria-haspopup="menu"
          (click)="menu.open(trigger.getBoundingClientRect().bottom, trigger.getBoundingClientRect().left, trigger)"
        >
          {{ control().options[activeTool()].label }}
        </button>
        <ejs-contextmenu #menu [target]="'#' + toolPrefix" [items]="menuItems()" (select)="choose($event.item.id)" />
        <p>{{ control().options[activeTool()].description }}</p>
      }
      @case ('TreeView') {
        <ejs-treeview [fields]="tree()" [selectedNodes]="[selected().toString()]" />
      }
      @case ('Breadcrumb') {
        <ejs-breadcrumb [items]="trail()" [enableNavigation]="false" />
      }
      @case ('Toolbar') {
        <ejs-toolbar [items]="tools()" (clicked)="choose($event.item.id)" />
        <p>{{ control().options[activeTool()].description }}</p>
      }
      @case ('Stepper') {
        <ejs-stepper [steps]="steps()" [activeStep]="selected()" />
      }
    }
  `,
  styles: `
    .slide {
      padding: 24px 42px;
      text-align: center;
    }
  `,
})
export class NavigationControl extends ControlComponent {
  protected readonly selected = computed(() =>
    this.control().options.findIndex((o) => o.id === this.read('selectedId')),
  );
  // A fixed wrapper keeps the Accordion from interpreting a leading "#" as a document selector.
  protected readonly panels = computed(() =>
    this.control().options.map((o) => ({
      header: '<span>' + asHtml(o.label) + '</span>',
      content: '<p>' + asHtml(o.description) + '</p>',
    })),
  );
  protected readonly headers = computed(() => this.control().options.map((o) => ({ text: asHtml(o.label) })));
  protected readonly toolPrefix = 'd2-toolbar-' + ++toolbarId + '-';
  protected readonly menuItems = computed(() =>
    this.control().options.map((option, i) => ({ text: option.label, id: this.toolPrefix + i })),
  );
  protected readonly tools = computed(() => this.headers().map((item, i) => ({ ...item, id: this.toolPrefix + i })));
  protected readonly activeTool = linkedSignal(this.selected);
  protected choose(id: string | undefined) {
    const index = this.tools().findIndex((item) => item.id === id);
    if (index >= 0) this.activeTool.set(index);
  }
  protected readonly steps = computed(() => this.control().options.map((o) => ({ label: o.label })));
  protected readonly trail = computed(() => this.menuItems().slice(0, this.selected() + 1));
  protected readonly tree = computed(() => {
    const keys = new Map(this.control().options.map((o, i) => [o.id, String(i)]));
    const parents = new Set(this.control().options.map((o) => o.parentId));
    return {
      dataSource: this.control().options.map((o, i) => ({
        key: String(i),
        label: asHtml(o.label),
        parent: keys.get(o.parentId),
        childrenPresent: parents.has(o.id),
        open: true,
      })),
      id: 'key',
      parentID: 'parent',
      text: 'label',
      hasChildren: 'childrenPresent',
      expanded: 'open',
    };
  });
}
