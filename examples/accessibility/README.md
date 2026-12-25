# Accessibility

A profile screen for VoiceOver and TalkBack: every part says what it is and what it does.

<img src="../../docs/images/examples/accessibility.jpg" width="240" alt="A profile with a photo, a progress bar, a Follow button and a slider">

**Use it for:** the pattern to copy for headings, pictures, buttons whose label changes, and actions on a row.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/accessibility
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Labels | What a picture shows, what a button will do now, and decoration that is left out | [`app.component.ts`](src/app.component.ts) |
| Actions | Reply and Archive on a message, offered by the screen reader | [`app.component.ts`](src/app.component.ts) |
| Controls | The slider and stepper from `ng-lynx/forms`, which bring their labels and values | [`app.component.ts`](src/app.component.ts) |

Try it on a phone with the screen reader on. VoiceOver has read an earlier version of this screen
on an iPhone. TalkBack hasn't been tried yet. In the web preview the labels do nothing.

**Read more:** [Accessibility](../../docs/guide/accessibility.md).
