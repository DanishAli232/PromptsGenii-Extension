# PromptsGenii v2

A rebuild of the PromptsGenii Chrome extension on a current stack. Same product,
same design, modern foundations.

```bash
npm install
npm run build      # -> dist/, load unpacked in chrome://extensions
npm run dev:ui     # dev server with a chrome.* shim, see "Dev harness"
npm run typecheck
```

## Stack

| | v1 (2022) | v2 |
|---|---|---|
| Build | Vite 3 + CRXJS | Vite 6, two configs (ES modules + IIFE content script) |
| UI | React 18, `jsxRuntime: "classic"` | React 19 |
| CSS | Tailwind 3, `tw-` prefix, `important: "#promptsgenii"` | Tailwind 4, `@theme` tokens, shadow-DOM scoped |
| Types | TypeScript 4.6, `any` throughout | TypeScript 5.7, `strict`, no `any` in app code |
| Firebase | 9 vendored SDK files in `public/` | no SDK — typed REST client in the worker |
| Isolation | none — injected into the page DOM | open shadow root |

## Why the content script moved behind an RPC

v1 called `fetch` and the Firestore SDK **from the content script**. A content
script runs in the host page's security context, so every request was subject to
that page's CSP and CORS — the extension broke on any site with a strict
`connect-src`.

All network access and Firestore now live in the service worker, reached through
a typed request/response layer:

```ts
const { prompts, promptscounts } = await rpc('prompts.list', { page: 0, type: 'all' })
```

`src/lib/rpc.ts` declares the method map; `src/background/handlers.ts` implements
it. Adding a method to the map without a handler is a type error.

Firestore is reached through a small typed REST client
([firestore-rest.ts](src/background/firestore-rest.ts)) rather than the SDK. The
full client holds a WebChannel stream an MV3 worker cannot keep alive across its
~30s idle teardown, and `firestore/lite` cannot be handed a raw ID token — it
wants the Auth SDK's internal token provider, which does not run in a worker
either. REST solves both and drops the worker from 165KB to 20KB. v1 never used
`onSnapshot`, so nothing is lost.

## Shadow DOM

The UI mounts into an open shadow root on a 0×0 fixed host attached to
`<html>` (not `<body>`, so SPAs that replace the body can't take it with them).

- `:host { all: initial }` cuts every inherited property from the page.
- Layout-critical properties are set as `!important` inline styles, so a page
  rule like `div { position: static !important }` can't win.
- The stylesheet is imported with `?inline` and adopted via
  `adoptedStyleSheets` — nothing is ever added to the page's own styles.
- **Fonts are registered with the FontFace API**, not `@font-face`. Font faces
  declared inside a shadow root are ignored by Chrome; they must go on
  `document.fonts`. This is why v1's Poppins rule never took effect (it also
  pointed at a hard-coded extension ID and used `format("ttf")`).

`src/dev/index.html` is a deliberately hostile test page — serif `!important`
fonts, uppercase text, dashed borders on every `div` — to make leaks obvious.

## Design tokens

The Tailwind colour **names** are inherited verbatim from v1's
`tailwind.config.cjs`, so porting markup is mechanical:

| token | value | |
|---|---|---|
| `primary` | `#0F1014` | app background (**not** the accent) |
| `search` / `textarea` | `#1B1C27` | inputs |
| `tabs1` / `tabs2` | `#1F2026` / `#24252D` | surfaces |
| `texttabs` | `#272936` | chips, action row |
| `magic` | `#7856D9` | accent |
| `magic-bright` | `#9556FF` | library page active tab |
| `textcolor` | `#797979` | muted text |

Dark-only, as v1 was. The values sit on custom properties in
`src/styles/theme.css`, so a light theme means overriding one block.

Poppins ships as WOFF2 (609KB of TTF → 198KB).

## Layout

```
src/
  background/    service worker: rpc, api, firestore, ai, auth, context menus
  components/
    sidebar/     the injected panel + the ask-about-an-image box
    ui/          button, card, input, switch, menu, spinner, skeleton, pagination
  content/       shadow-DOM mount, font loading, page insertion
  newtab/        prompt library + license manager
  options/
  lib/           rpc, types, prompt model, providers, storage
  dev/           dev-only harness — excluded from the build
```

## Entry points

| Surface | How it opens |
|---|---|
| Sidebar | toolbar icon, `Alt+Shift+S`, or the floating launcher |
| Ask about an image | right-click → PromptsGenii → Get prompt / Custom / Upload |
| Prompt library | sidebar → Settings → Prompts Library |
| License management | sidebar → Settings → License Management |
| Options | chrome://extensions → Details → Extension options |

There is **no toolbar popup** — clicking the icon toggles the sidebar, as v1
did. The new tab page is **not** overridden; the library is a normal page
opened on demand.

A dialog rendered inside the sidebar panel would centre itself on the panel,
not the page: the panel carries a `transform`, which makes it the containing
block for `position: fixed` descendants. The Custom box is therefore a sibling
of the panel, never a child.

## Firebase schema

Read off the live `promptcreator360` project, not inferred from v1's `any`-typed
code:

```
filters/{Category}   data: { title, data: [{ title, image }] }
                     17 documents, no subtitle on any of them → 1,771 items
templates/{Name}     data: { title, subtitle, data: [{ title, image }] }
                     42 documents = one per (title, subtitle) → 8 categories, 3,683 items
users/{randomId}     email, plan, adminLogin, defaultKey, userInfo,
                     History[], bookmarks[{ maintitle, data[] }], uuids[]
```

**Filters and Templates are shaped differently, and so are their tabs.**
Filters are one level: category chips over a flat 4-column grid of 115px tiles.
Templates are two levels — 8 categories each holding 2–8 sub-categories
(Architecture alone spans Highrise, 3D Models, Brutalist, Futuristic, Iconic
Landmarks, Illustrations, Modern and Nature) — rendered as category chips, a
second row of text-only sub-chips, then a two-column masonry of full-width
images at natural height.

Template `title` values *are* the prompt, Midjourney flags included; v1 stripped
them with `title.replace(/--[\w\s,:;.-]+/g, "")` before inserting, and so does
`stripFlags()`.

Three things here are easy to get wrong, and v1's code only worked because it
happened to do them:

- **The `users` document id is a random Firestore id, not the auth UID.** A
  direct `users/{uid}` read always 404s. v1 located the row with
  `where("email","==",…)` and stored the resulting *document id* as `userID`;
  the port does the same, so existing accounts keep their data.
- **History lives under `History`** — capital H — not `prompts`.
- **Bookmarks are stored server-side**, grouped by source category as
  `{ maintitle, data: [{ type, title, image }] }`.

`templates` holds several documents per title (Architecture appears three times,
split by subtitle). They are merged under one heading, as v1 did; without that
the category chips repeat and React sees duplicate keys.

Writes use `updateMask.fieldPaths` — without it Firestore replaces the whole
document and silently drops every field not sent.

## Bugs fixed in the port

- `promptGenerator` appended a trailing comma to **every** segment
  (`index === array.length` is never true), which the textarea then patched over
  with a chain of `.replaceAll(",,", ",")` calls. Fixed at the source.
- Every API URL contained a double slash (`${url}/os/...` where `url` already
  ended in `/`).
- Context menus were created only in `onInstalled`, so they disappeared when the
  worker recycled. Now rebuilt on `onStartup` too.
- The context-menu click handler referenced a `submenu3` item that was never
  created — the "upload" path was dead.
- `userID` was read on every request but only written on install, so early calls
  went out with `undefined` in the path.
- `JSON?.parse(...)` appeared at a dozen call sites — an optional chain on the
  global `JSON`, which is never nullish, so it guarded nothing. Parsing is now in
  one place and actually handles malformed data.
- Image→prompt passed the remote page URL straight to the provider, which failed
  with `400 Invalid image` behind auth or a referer check, then retried through a
  second code path. Images are now fetched and inlined as base64.

## Dependencies dropped

`react-dnd`, `react-custom-scrollbars`, `react-switch`,
`react-detect-click-outside`, `react-spinners`, `masonry-layout`,
`react-tagcloud`, `@frank-mayer/react-tag-cloud`, `react-paginate`,
`react-js-pagination`, `react-paginate-in-peace` (all three, simultaneously),
`bootstrap`, `moment`, `openai`, `@google/generative-ai`, `tiktoken`,
`tw-elements-react`, `firebase-admin`, `os`, `uuid`.

Replaced by ~400 lines of local components. The AI providers are plain `fetch`
calls to the same REST endpoints — no SDKs in the worker.

Note `useClickOutside` uses `event.composedPath()`: inside a shadow root a
click's `target` is retargeted to the host, so the usual `contains(e.target)`
test reports "outside" for every click and menus close the instant you touch
them.

## Dev harness

`npm run dev:ui` serves three pages with a `chrome.*` shim and fixtures, so the
whole UI can be developed and tested without loading the extension:

- `/dev/` — content script on a hostile host page
- `/dev/newtab.html` — prompt library (`?license=true` for the license manager)
- `/dev/popup.html` — toolbar popup

`Alt+Shift+S` toggles the sidebar there, same as the real shortcut.

## Authentication

Email/password, as in v1 — `accounts:signInWithPassword` over REST, which needs
no OAuth client and works inside the service worker. Sign-up, password reset and
automatic token refresh (ID tokens last an hour; the worker can wake up long
after) are wired to the same endpoints.

Google sign-in is offered as a secondary option when configured. v1 used
Firebase's `signInWithPopup` from the content script, which MV3 blocks outright —
the popup flow needs a same-origin auth handler and a content script has the
*page's* origin.

## Optional — Google sign-in setup

Email/password works with no setup. To *also* enable the Google button, it is
wired to the Web application OAuth client
`101189196820-s0615qo85b8av49956nobv1i9oqh99u6` (set in
`GOOGLE_WEB_CLIENT_ID`). v1 used Firebase's `signInWithPopup` from the content
script, which MV3 blocks — the popup flow needs a same-origin auth handler and a
content script has the *page's* origin. The replacement runs
`chrome.identity.launchWebAuthFlow` and exchanges the Google credential via
Firebase `accounts:signInWithIdp`.

**Remaining step:** that client must authorize the extension's redirect URI, or
Google rejects sign-in with `redirect_uri_mismatch`. In
[Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials?project=promptcreator360),
open the client and add:

```
https://<EXTENSION_ID>.chromiumapp.org/
```

Add one entry per ID you use — the published Web Store ID and your local
unpacked ID differ. Extension IDs found in v1's source:
`ppefhopldpcklncpneoniajoacfngkpd`, `mdcaekolajjdecjcbkaddcdnocjinpli`.

The exact URI is shown, ready to copy, in the extension's **Options page →
Google sign-in** card, which reads it from `chrome.identity.getRedirectURL()`.

Unpacked extensions get a new random ID per machine unless you pin one. To keep
it stable, either publish under an existing Store ID, or pack once
(chrome://extensions → Pack extension) and add the resulting public key as
`"key"` in the manifest.

If that client turns out to be a **Chrome Extension** type rather than a Web
application, move the ID out of `GOOGLE_WEB_CLIENT_ID` and into the manifest as
`oauth2.client_id` instead — the code takes that path automatically and needs
no redirect URI.
