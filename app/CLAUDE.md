# Benchlog

Personal inventory for electronics (laptops, tablets, monitors, cameras, chargers, cables) with warranty tracking. Owner: ShahGul. Hosting target: Cloudflare Pages or an Oracle OCI VM. Repo: github.com/shahgul/benchlog.

## Adding an item

When the owner says they bought or own something, follow [`.claude/skills/benchlog-add-item/SKILL.md`](../.claude/skills/benchlog-add-item/SKILL.md). No agent can save into Benchlog by itself yet, because the data lives in the owner's browser.

## Commands

- `npm install` once, then `npm run dev` (http://localhost:5173)
- `npm run build` runs `tsc -b` then `vite build`; `npm test` runs vitest; `npm run lint` runs oxlint. Run all three before finishing any change.

## Stack

Vite, React 19, TypeScript, react-router-dom (BrowserRouter), idb-keyval for storage, vitest. No UI framework and no CSS framework: plain CSS with variables. Fonts come from `@fontsource` packages.

## Where things are

- `src/types.ts`: `Item` (with `spec`, `art`, `use`), `Draft`, `CATEGORIES`, `USES`
- `src/kinds.ts`: one entry per drawing: label, board, width, category
- `src/art/stickers.ts`: the drawings. The only copy.
- `src/item.ts`: `normalizeItem` and `normalizeData`, used on load and on import. Add new fields there so old data keeps working.
- `src/store.tsx`: `StoreProvider` and `useStore()`. The whole data set (`{ items, nextTag }`) lives in IndexedDB under key `benchlog-v1`. Attachments are data URLs inside each item (4 MB limit per file). Nothing is written if the saved list cannot be read.
- `src/search.ts`: the deterministic answers behind Ask
- `src/styles/`: `base.css` (tokens, boards, tags, long tags), then one file per area
- `src/pages/`: Board `/`, Recent `/recent`, Ask `/ask`, ItemFormPages `/items/new` and `/items/:id/edit`, ItemPage `/items/:id`, Places `/places`, Timeline `/timeline`, Backup `/backup`, NotFound. `/items` redirects to `/`.

## Owner decision, 2026-12-23: the tool board (replaces Signal)

The approved design is [`mockups/toolboard.html`](mockups/toolboard.html), a standalone file with fictional sample data. `mockups/signal.html` is history only. Binding points:

- Benchlog is about what you own. Every item hangs as a drawing on a painted tool board, grouped by kind.
- Tags show the name and the main spec only. No price on tags.
- Warranty is a minor detail: nothing about it on the main screen. It stays on the item page and in ask answers.
- Keep the plug-and-socket logo, the drawings, the on-screen Add flow and ask search. Dark mode is off by default, via `html[data-scheme]`.
- The mockup has no Places, Timeline or Backup screens. Keep all three; the owner asked on 2026-12-23 for Places and Timeline to be built in the tool-board style.
- Plain CSS and inline SVG. Dela Gothic One for headings, Atkinson Hyperlegible for text, loaded through `@fontsource`.
- Colour is never the only signal. Motion responds to a user action. Respect `prefers-reduced-motion`.
- Copy: plain verbs, active voice, specific errors that say how to fix the problem.
- Responsive down to 390 px wide, with visible keyboard focus.

## Gotchas already hit

- `useEffect` callbacks must not return a value: use a block body, not an arrow expression.
- Import fontsource weights without the `.css` suffix (`@fontsource/big-shoulders-display/700`); `src/fonts.d.ts` declares the module.
- Chrome blocks opening `data:` URLs in a new tab, so images open in the lightbox `<dialog>` and PDFs use a `download` link.
- Don't reuse short class names across components (`.left` once collided with `.actions.left`).
- The app uses real URLs, so the server must fall back to `index.html` (see README).

## Roadmap

1. Server and sync, so agents can add items (next; plan below is a draft, not approved).
2. Installable PWA with warranty expiry notifications
3. QR labels that open `/items/:id` when scanned
4. Service and repair history per item

### Server and sync, draft plan

- One small Node (Fastify) service with SQLite on the OCI VM, behind the existing Caddy and Cloudflare, deployed through `shahgul-infrastructure`. It serves the built app and `/api`. Attachments are files on disk, named by hash. Nightly backups.
- One owner login with a session cookie. A separate agent token that may only search and create items, revocable, with each write logged.
- The server assigns tags. Each item carries a `rev`; edits merge per field, an edit beats a delete, deletes are soft.
- The app stays offline-first: IndexedDB remains the working copy behind `useStore`, with a queue of unsent changes. JSON export keeps working.
- First run uploads the browser's list once, after downloading a JSON backup.
- Order: (1) API, schema and tests; (2) app sync; (3) agent add-item call and skill update; (4) deploy. A new host name also needs an Operate Dashboard catalog row.

Data contains serial numbers and invoices. Keep the repo private and never commit exported backups.
