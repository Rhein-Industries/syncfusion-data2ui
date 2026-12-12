# Controlling the size

The panel `data2ui-case-panel` shows the assistant's assessment of a case. This guide explains how you set its size and whom you allow to change it. Everything applies to `data2ui-case-view` in the same way. [Getting started](getting-started.md) describes how to add the panel and pass the token.

## How the frame behaves

The frame around the panel behaves like an iframe.

- It fills the surrounding element. Width and height are 100%.
- Its content never determines its size (CSS `contain: strict`). New data moves nothing on your page.
- Content that does not fit scrolls inside the frame.
- If the surrounding element has its own width and height, the frame never gets larger than this element. This holds for every size, no matter who sets it. The only exception: with `'free'`, the frame is at least 200 × 200 pixels.
- If the surrounding element has no height of its own, the frame is `480px` high. If the width of the element depends on its content, for example as `inline-block`, the frame is `360px` wide. A div without its own width is as wide as its space, and the frame fills it. You change the two values with the CSS variables `--d2-height` and `--d2-width`.

Give the surrounding element a height. Then you decide on the space, not the default value.

## Collapsible sidebar

The [sidebar demo](controls.md#combine-controls-in-a-sidebar) gives the panel a bounded height inside a grid. Use `minmax(0, 1fr)` for the scrolling row and `min-height: 0` on the wrapper. This lets the panel scroll while the header and toggle stay visible. Add `overscroll-behavior: contain` to keep scrolling inside the panel.

Keep the panel mounted while collapsed so drafts, the connection and the scroll position survive. Set `inert` and `aria-hidden` on the content while it is hidden. Keep the toggle outside the hidden content, point `aria-controls` at the wrapper and bind `aria-expanded` to the open state. When a field has an open popup, Escape dismisses the popup first. When Escape collapses the sidebar, return focus to the toggle. The app owns the sidebar and passes `locked` to the panel.

## Who may change the size

Three parties can change the size: the web app (your code, through `size`), the operator (in the panel) and the assistant (with a size request from the backend). With `[sizes]` and `locked` you set what the operator and the assistant may do.

| Setting                    | Assistant          | Operator                               | Web app through `size` |
| -------------------------- | ------------------ | -------------------------------------- | ---------------------- |
| no `[sizes]` (default)     | nothing            | nothing                                | any size               |
| `[sizes]` with named sizes | only these sizes   | only these sizes, with buttons         | any size               |
| `[sizes]="'free'"`         | any size in pixels | any size, with the mouse at the corner | any size               |
| `locked` in addition       | nothing            | nothing                                | any size               |

`[(size)]` is the current size. You can always read and set it, even with `locked`.

| Value of `size`               | Effect                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `null`                        | The frame fills the surrounding element.                                     |
| a name, for example `'small'` | The size with this name from `[sizes]` applies.                              |
| `{ width, height }`           | Pixels, 200 to 4000 per side. A side that is missing or 0 fills the element. |

## Fixed space

Without `[sizes]`, neither the assistant nor the operator changes the size. The div sets the space.

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-case-assistant',
  imports: [Data2uiCasePanel],
  template: `
    <div class="place">
      <data2ui-case-panel [caseId]="caseId()" />
    </div>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 560px;
    }
  `,
})
export class CaseAssistant {
  readonly caseId = input.required<string>();
}
```

The examples in this guide pass no token on the component. They take it from `accessToken` in `provideData2ui`.

## Setting and reading named sizes

You list the allowed sizes by name. With two or more sizes, the panel shows the operator one button for each. The button shows the name. The assistant requests the same names, so agree on them with the backend.

```ts
import { JsonPipe } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiSize, type Data2uiSizes } from '@rhein/syncfusion-data2ui';

/** Only these sizes are allowed. The backend knows the names too. */
const SIZES: Data2uiSizes = {
  small: { width: 320, height: 240 },
  large: { width: 560, height: 420 },
};

@Component({
  selector: 'app-sized-assistant',
  imports: [Data2uiCasePanel, JsonPipe],
  template: `
    <button type="button" class="e-btn" (click)="size.set({ width: 420, height: 300 })">Set to 420 × 300</button>
    <button type="button" class="e-btn" (click)="size.set(null)">Fill the div</button>
    <span>Current: {{ size() | json }}</span>
    <div class="place">
      <data2ui-case-panel [caseId]="caseId()" [sizes]="sizes" [(size)]="size" />
    </div>
  `,
  styles: `
    .place {
      height: 440px;
    }
  `,
})
export class SizedAssistant {
  readonly caseId = input.required<string>();
  protected readonly sizes = SIZES;
  protected readonly size = signal<Data2uiSize | null>('small');
}
```

`size.set(…)` sets the size. `size()` returns the current value, also after the operator's choice or a size request from the assistant. If you only want to hear about changes, use `(sizeChange)`. You can set a size in pixels under every setting. A name only works if it is in `[sizes]`.

## Free size

With `'free'`, any size within the surrounding element is allowed. The operator drags the corner of the panel with the mouse. When they let go, `size` contains the new size as `{ width, height }`. The fields `caseId` and `size` come from the component above. A name has no effect with `'free'`. The initial value of `size` is therefore `null` or a size in pixels here, not `'small'`.

```html
<data2ui-case-panel [caseId]="caseId()" [sizes]="'free'" [(size)]="size" />
```

## Locking

`locked` locks the size for the assistant and the operator, even if `[sizes]` is set. The buttons and the corner for dragging disappear. The size stays as it is. You can still set `size` yourself.

```html
<data2ui-case-panel [caseId]="caseId()" [sizes]="sizes" locked [(size)]="size" />
```

The bare attribute is enough. With `[locked]` and a boolean you lock the size when you need to. The field `sizes` also comes from the component above.

## Size requests from the assistant

The backend sends the size request in the field `size` of the `CaseView`, with `name`, `width` and `height`. It does not know what the web app allows. That is why it always sends the name and the pixels together. [Building the backend](backend.md) describes the contract for this.

| You allow            | What counts in the size request                                                              |
| -------------------- | -------------------------------------------------------------------------------------------- |
| named sizes          | `name`. A name that is not in `[sizes]` has no effect.                                       |
| `'free'`             | `width` and `height`. 0 fills the element in this direction. If both are 0, nothing changes. |
| nothing, or `locked` | nothing                                                                                      |

- A size request takes effect when it changes. The same size request in every state changes nothing. If the size request is missing later, the size stays.
- The panel applies the first size request at once. After that, it applies at most `sizeChangesPerMinute` size requests per minute. The default is 6, so one size request every 10 seconds. While it waits, it keeps only the newest size request. [Limits and crashes](limits.md) explains how to change the value.

In a conflict, this order of precedence applies:

1. Web app. If you set `size`, your value applies at once. A size request that is still waiting is dropped. The next changed size request from the assistant takes effect again. If you want to prevent that, set `locked`.
2. Operator. Their choice applies at once, without a waiting time. After that, size requests from the assistant have no effect until another case appears or you set `size`. Another case does not change the size by itself, but its first size request counts again.
3. Assistant. Its size request applies as long as neither you nor the operator decides otherwise.

## Special cases

| Situation                                                 | What happens                                                                                                                                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| You set a name that is not in `[sizes]`                   | The frame fills the element. In development mode, a warning appears in the console.                                                                                                    |
| The chosen name is no longer in `[sizes]`                 | If `[sizes]` is now `'free'`, `size` becomes the size in pixels that the name had. Otherwise `size` becomes `null`. `sizeChange` reports the new value to you.                         |
| `[sizes]` contains only one size                          | The panel shows no buttons. The assistant can still request this size.                                                                                                                 |
| A value is less than 200 (and not 0) or greater than 4000 | The panel draws at least 200 and at most 4000 pixels per side. This holds for size requests, for values in `[sizes]` and for `size`. `size()` still returns the value that you set.    |
| The operator drags the corner with `'free'`               | The frame does not get smaller than 200 × 200 pixels, not even in a smaller element. Apart from that, it does not get larger than a surrounding element with its own width and height. |
| Keyboard and touch with `'free'`                          | The corner can only be dragged with the mouse. Offer named sizes, or your own controls that set `size`, like the two buttons in the example above.                                     |

## Height that follows the content

In some places the content should determine the height, for example in an overview. There, you remove the separation on purpose:

```css
data2ui-case-view {
  contain: layout paint style;
  height: auto;
}
```

The rule belongs in the `styles` of the component that contains the panel, or in your global CSS. For `data2ui-case-panel`, write the same rule with that name. The package's rule for the frame has the lowest possible specificity (`:where`), so your rule needs no `!important`. The consequences:

- The content determines the height. New data can move what is below it on the page.
- A height from `size` or `[sizes]` takes precedence over this rule. So do not set a height in this place.

The page "Data types" of the demo shows every data type in this way.
