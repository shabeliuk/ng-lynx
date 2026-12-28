# GenUI example — retirement planner

An Angular Lynx app where a real LLM holds the conversation and generates the
UI, and plain TypeScript does the maths.

You describe the retirement you want ("retire at 60, travel twice a year, buy a
small boat"). The assistant replies with **generated screens**: sliders, number
fields and choices pre-filled from what you said. After a few rounds it shows
how big a pot you need and how much to invest every month, under pessimistic,
base and optimistic markets, with live what-if sliders.

<img src="../../docs/images/examples/genui.jpg" width="240" alt="The planner asks what your retirement looks like, with sliders and choices to answer">

**Use it for:** assistants that answer with a form, a chart or a choice instead of a paragraph, and screens your
server decides.

Two protocol demos sit alongside it as extra tabs: **A2UI** (JSON messages) and
**OpenUI** (streamed UI language), both on canned agents.

> ⚠️ **Demo only, not a pattern for a production app.** It handles your LLM key in two
> ways that are fine on your own machine but unsafe in a real app:
>
> - **The dev server's proxy is open to your network.** While `npm run dev` runs, anyone
>   on the same Wi-Fi can call `/api/chat` and spend your key. Run it on a network you
>   trust, and stop the server when you're done.
> - **`PLANNER_EMBED_KEY=true` puts the key inside the bundle**, where anyone who gets
>   the bundle can read it. Never share or publish a bundle built with it.
>
> Use a separate key you can revoke, keep it in `.env.local` (gitignored, never commit
> it), and in a real app keep the key on a server you control, behind your own
> authentication.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/genui
cp .env.example .env.local              # then paste your key into it
npm run dev
```

- **Web:** `http://localhost:3000/__web_preview?casename=main.web.bundle`
- **Lynx Explorer:** paste the printed `main.lynx.bundle` URL. It uses your LAN
  IP, and the phone reaches the LLM proxy through the same address.

**The key.** Get a free Gemini key at <https://aistudio.google.com/apikey> and
put it in `.env.local` (gitignored) as `GEMINI_API_KEY=…`. The dev server logs
which model it picked. The free tier is Flash-only and the proxy picks the
newest Flash automatically. Pin one with `LLM_MODEL`. Any other
OpenAI-compatible provider (Groq, OpenRouter, a local Ollama) works through
`LLM_BASE_URL` + `LLM_API_KEY`; see `.env.example`.

**Embedding the key for demo builds.** Add `PLANNER_EMBED_KEY=true` to
`.env.local`, and the key, the chosen model and the system prompt are baked
into the bundle. The app then calls Gemini **directly**, with no server
anywhere, so a `npm run build` bundle or a phone without your laptop gets the
real LLM too. The badge then reads "… · in-app key", and the build prints a
warning. Gemini's endpoint allows browser calls (CORS), so this works in the
web preview as well as on device.

> ⚠️ **Anything in a bundle can be read by anyone who has the bundle.** Only do
> this for a demo you control, with a key you're prepared to revoke (AI Studio
> lets you make a separate one). Without the flag, the key never enters the
> bundle; that was verified by building with a fake key and searching the
> output.

**No key? It still works.** Without one (and in production builds, which have
no proxy) the planner runs an **offline demo agent**: the same four rounds of
questions and the same results screen, scripted. The badge at the top says
which agent you're talking to.

> **Free-tier privacy.** Google may use free-tier prompts to improve its
> products. Use made-up numbers, not your real finances, unless you're on a
> paid tier.

## iOS app

The planner runs as a native app in the repository's iOS host,
[`packages/device-tests/ios-host`](../../packages/device-tests/ios-host).
[Build an iOS app](../../docs/guide/ios-app.md) covers the setup, signing and your iPhone. From this folder:

```bash
npm run dev          # the dev server, with the planner's LLM proxy
npm run ios          # build, install and launch on the booted simulator
npm run ios:device   # the same on a connected iPhone
npm run ios:release  # the bundle inside the app, no dev server
```

If the dev server picked a port other than 3000, add `-- --port <number>`. Anyone on your network can
reach the dev server, and so the LLM proxy and your key: keep to trusted Wi-Fi.

**Which agent you get** depends on how the app was launched:

- **`npm run ios` / `npm run ios:device`:** the Debug app loads from the dev server → Gemini through the
  proxy.
- **Tapping the icon on the home screen, and release builds:** the copy of the bundle inside the app, so it
  works away from the Mac. It's the **offline agent**, unless the key is embedded
  (`PLANNER_EMBED_KEY=true`, see above, then build again).

**What it took on top of the Sparkling template.** Each fix below was
found by running the app on the iOS 26.5 simulator; the web preview could
not have shown any of them.

| Symptom | Cause | Fix |
| --- | --- | --- |
| Text fields and the message box render as nothing | `<input>`/`<textarea>` live in the **`XElement`** pod, which the template omits (Lynx Explorer ships it) | `pod 'XElement'` in the host's `Podfile`, in step with `Lynx` |
| Pre-filled fields show empty but still submit their value; the message box keeps its text after Send | Native inputs have **no `value` attribute** — text is set with the `setValue` UI method | ng-lynx's `LynxModel` and the OpenUI `TextField` now call `setValue` too (`runtime/src/input-value.ts`) |
| Debug app always loads the bundled copy, never the dev server | The CLI passes `SPARKLING_DEV_SERVER_HOST/PORT`, but the template only reads a URL saved in its debug dialog | `DebugDevURLSupport.swift` honours the CLI's variables |
| "Could not reach the dev server" on a Debug build | `output.assetPrefix: 'asset:///'` also became the **dev** bundle's public path, so `/api/…` stayed relative | the dev bundle keeps its own `assetPrefix` |
| …and again after every native build | a native build ran a production build into `dist/`, which the running dev server serves from disk | `ios-app.mjs` builds into a temporary folder |
| A good model response rendered as "no root" | PrimJS streams `ArrayBuffer` chunks and has no `TextDecoder`; the reader assumed browser `Uint8Array`s | `stream-text.ts` handles every chunk shape (tested against a PrimJS simulation) |
| Offline agent: `e.at is not a function` | PrimJS has no `Array.prototype.at` (it lacks most ES2021+ built-ins) | index instead of `.at(-1)`; the ng-lynx runtime now polyfills `at` and the other built-ins PrimJS lacks (docs/contributing/build-integration.md) |
| A web bundle inside the iOS app | `pluginAngularLynx` configured `web` even when the app declares only `lynx` | the plugin now configures declared environments only |
| On a real iPhone the planner is always offline | The dev server had stopped, and a home-screen launch loads the packaged bundle, which has no proxy. (It was first blamed on the dev server listening on `localhost` only; measured, it listens on every interface.) | `npm run ios:device` checks the server is reachable before building; for the LLM away from the Mac, `PLANNER_EMBED_KEY=true` puts the key in the packaged bundle |

**Engine version.** The iOS app runs **Lynx 4.0.3**, the newest iOS pod
(Lynx 4.1 and later have none yet), pinned in the host's `Podfile`. Sparkling 2.1.0-rc
itself pins 3.9.0; the host's pins replace it. What came with Lynx 4 (4.0.3 since 2026-12-17):

- **It links [`ng-lynx-biometrics`](../../packages/ng-lynx-biometrics),
  [`ng-lynx-secure-storage`](../../packages/ng-lynx-secure-storage) and
  [`ng-lynx-canvas`](../../packages/ng-lynx-canvas)** through Lynx Autolink. The planner doesn't use
  them; [`examples/device-security`](../device-security) and [`examples/canvas`](../canvas) are run
  in this host.
- **`<animax-view>` (Lottie) works.** The `AnimaX` pod needs a 4.0 engine, and
  its Lynx bridge ships in XElement only from 4.2, so the bridge is vendored
  from Lynx's 4.1.0 tag as a local pod, `LocalPods/LynxAnimaXBridge`.
- **No `Sparkling-DebugTool`:** 2.1.0-rc.36 pins Lynx 3.9, so the Debug app has
  no Lynx DevTool panel. DebugRouter stays.
- **`<markdown>`** is registered by XElement itself; the app's own
  registration is gone.

The bundle's `targetSdkVersion` (3.2) loads on all of these.

**Also the device tests' host.** `test:iphone` in `packages/device-tests` loads its own bundles into this app
on a phone, with two launch variables that only Debug builds read
([Device testing](../../docs/contributing/device-testing.md#on-a-real-iphone)).

## How it fits together

```
 you ──text / form answers──► planner.component ──► agent.ts ──► /api/chat ──► Gemini
                                   ▲    │                          (dev-server proxy,
                                   │    │                           holds key + prompt)
                                   │    ▼
                   profile.ts ◄── harvestAnswers        OpenUI Lang, streamed
                  (confirmed        (form state)             │
                   answers)                                  ▼
                       │                              <openui-renderer>
                       ▼                              + planner components
             tools.ts: calculate_plan ◄── Query("calculate_plan", {…$sliders})
                       │
                       ▼
                   calc.ts (deterministic, unit-tested)
```

| File | Role |
| --- | --- |
| `src/planner/calc.ts` | The maths: real-terms projection, UK 2026/27 income tax / EU flat rate, gross-up of withdrawals, required pot, required monthly contribution, depletion age, earliest affordable retirement age. |
| `src/planner/profile.ts` | The profile and **the naming contract**: a form input bound to `$retirementAge` fills `retirementAge`. Coercion, range checks, UK/EU defaults. |
| `src/planner/contract.ts` | What app and model share: the `PlanSummary` / `ScenarioTable` / `ProjectionChart` components and the `calculate_plan` tool schema. |
| `src/planner/components.ts` | Angular renderers for those components. They draw the calculator's numbers, never the model's. |
| `src/planner/tools.ts` | `calculate_plan`, run on the device when a generated `Query()` asks. |
| `src/planner/conversation.ts` | The `<planner_state>` block appended to every user turn: confirmed profile, what's missing, next step. |
| `src/planner/agent.ts` | Who answers: the direct client (embedded key), the dev-server proxy, or the offline agent. Streaming, with a whole-body fallback. |
| `src/planner/llm-wire.ts` | The chat-completions wire format both the proxy and the direct client speak: request body, SSE parsing, model pick, errors. |
| `src/planner/scripted.ts` | The offline agent's screens. |
| `server/prompt.ts` | The system prompt: upstream `buildOpenUiSystemPrompt` + planner components, tool and product rules. |
| `server/llm-proxy.ts` | `/api/health` + `/api/chat`, mounted into the rspeedy dev server by a small rsbuild plugin. |
| `server/embed.ts` | Build time: defines `__PLANNER_EMBEDDED__` (key + model + prompt) when `PLANNER_EMBED_KEY=true`, else `null`. |

> Editing anything under `server/`? Restart `npm run dev`. rspeedy restarts
> itself when `lynx.config.ts` changes, but in the same Node process, so
> modules the config imports stay cached at their old version.

### The rules that make it trustworthy

- **The model never does arithmetic.** Every figure on screen comes from
  `calc.ts`, through `calculate_plan`. The model only composes the screen
  (`PlanSummary(plan)`) and may suggest *inputs* ("two long trips ≈ £9,000"),
  which you see and adjust before they count.
- **Only submitted answers change the profile.** Nothing the model *says*
  becomes a fact. `harvestAnswers` reads the form you submitted, rejects
  out-of-range values back to the model, and the "What I know" chips show
  exactly what's been confirmed.
- **The app, not the transcript, is the memory.** Each turn carries
  `<planner_state>`, so the model never has to remember what it asked. That
  keeps smaller and faster models on track too.
- **Broken screens are corrected, once.** A response that doesn't parse gets one
  automatic correction round, following upstream's guidance for bounded
  retries.

## Tests

```bash
npm test
```

58 tests on Node's built-in runner, no key needed:

- **The calculator**, against independent oracles: published UK tax figures,
  closed-form annuities, and "paying the recommended amount exactly funds the
  plan".
- **The answer contract.**
- **Every prompt example and every offline screen** parse with zero validation
  errors against the prompt-side library.
- **The proxy**, end to end against a fake OpenAI-compatible upstream.
- **The embed switch**, including that the key stays out unless you opt in.
- **SSE parsing**, at every possible chunk cut point.

`verify:genui-openui-parity` (in `packages/ng-lynx`) guarantees the
Angular OpenUI library matches the signatures the prompt teaches.

## Assumptions and limits

All amounts are in **today's money**. Inflation defaults to 2.5%. Returns are
illustrative and net of fees; they vary by investment style (see
`RETURN_ASSUMPTIONS`).

- **UK tax:** rest-of-UK 2026/27 bands, held flat in real terms. They're frozen
  in cash terms until April 2031, so this is mildly optimistic for near-term
  retirees; Scotland differs. 25% of each pension withdrawal is tax-free; the
  £268,275 lump-sum cap isn't modelled.
- **UK State Pension:** defaults to the full new rate, £12,547.60/year, from 67
  or 68 depending on birth year.
- **EU:** one effective tax rate you supply, and the state pension from your
  national statement.
- **Not financial advice.**
