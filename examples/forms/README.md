# Forms

`@angular/forms` on native inputs: reactive forms, `ngModel` and validators work as they do on the web, with ten
controls for what a phone has no input for.

<img src="../../docs/images/examples/forms-signup.jpg" width="240" alt="A sign-up form with text fields, a select, dates and a slider">
<img src="../../docs/images/examples/forms-theme.jpg" width="240" alt="The controls in a green theme">

**Use it for:** sign-up and checkout, field reports, back-office tools, settings.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/forms
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=theme`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Sign up | A reactive `FormGroup` next to `ngModel`, with errors, filling and resetting from code. Select, date, time, autocomplete, radio, segments, slider, stepper, toggle and checkbox | [`sign-up/`](src/sign-up/sign-up.component.ts) |
| Keyboard | A form that moves up with the keyboard, and Return that submits. `[(lynxModel)]` alone, without `@angular/forms` | [`keyboard/`](src/keyboard/keyboard.component.ts) |
| Themes | Three palettes for every control, each one class with a few CSS variables | [`theme/`](src/theme/theme.component.ts), [`app.css`](src/app.css) |

**Read more:** [Forms](../../docs/guide/forms.md), [Events](../../docs/guide/events.md).
