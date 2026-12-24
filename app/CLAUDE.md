# Benchlog

Personal inventory of everything the owner owns (electronics and home appliances so far) with warranty tracking. Owner: ShahGul. Hosted on an Oracle OCI VM, served by `../server`. Repo: github.com/shahgul/benchlog.

## Adding an item

When the owner says they bought or own something, follow [`.claude/skills/benchlog-add-item/SKILL.md`](../.claude/skills/benchlog-add-item/SKILL.md). An agent can save by itself only through a running sync server, at `https://bencho.shahgul.com`.

For drawings, folder stickers, tags, colours and on-screen text, follow [`.claude/skills/benchlog-design/SKILL.md`](../.claude/skills/benchlog-design/SKILL.md).

## Commands

- `npm install` once, then `npm run dev` (http://localhost:5173)
- `npm run build` runs `tsc -b` then `vite build`; `npm test` runs vitest; `npm run lint` runs oxlint. Run all three before finishing any change.

## Stack

The product is called Bencho; the repository keeps the name benchlog.

Vite, React 19, TypeScript, react-router-dom (data router, so navigation can run as a view transition), idb-keyval for storage, vitest. Plain CSS with variables, plus Tailwind v4 without preflight for newer components (`src/styles/tailwind.css`). `motion`, `radix-ui` and `react-day-picker` for motion, dropdowns and the calendar. Fonts come from `@fontsource-variable` packages.

## Where things are

- `src/types.ts`: `Item` (with `spec`, `art`, `use`), `Draft`, `CATEGORIES`, `USES`
- `src/kinds.ts`: one entry per drawing: label, board, width, category
- `src/art/stickers.ts`: the drawings and the other phone and tablet bodies. The only copy.
- `src/art/drawing.ts`: which drawing and kind an item hangs as
- `src/folders.ts`, `src/components/KindFolder.tsx`: when a kind hangs as a folder, and its front
- `src/components/usePegs.ts`: hold, drag, swing and drop on the board. `src/order.ts`: where a moved item hangs (`pos`, synced). `src/components/Peek.tsx`: the quick look
- `src/components/KindPicker.tsx`: the drawing picker on the item form. `guessArt` in `art/drawing.ts` picks one from the typed name
- `src/components/WarrantyQueue.tsx`: the one-tap warranty questions on Timeline. "No warranty" is stored as `noWarranty`
- `src/item.ts`: `normalizeItem` and `normalizeData`, used on load and on import. Add new fields there so old data keeps working.
- `src/store.tsx`: `StoreProvider` and `useStore()`. The whole data set (`{ items, nextTag }`) lives in IndexedDB under key `benchlog-v1`. Attachments are data URLs inside each item (4 MB limit per file). Nothing is written if the saved list cannot be read.
- `src/sync/`: `protocol.ts` (wire contract, shared with `../server`), `merge.ts` (pure diff and merge), `engine.ts` (one sync round), `auto.ts` (turning on and checking for changes), `SyncPanel.tsx`. IndexedDB stays the working copy.
- `src/search.ts`: the deterministic answers behind Ask
- `src/holding.ts`: item status and who has a thing. Lent is still the owner's; given, sold, lost and binned are gone from the boards. A field added to stored items goes in `ADDED_FIELDS` (`sync/protocol.ts`) so old data and open browsers keep working.
- `src/styles/`: `base.css` (tokens, boards, tags, long tags), then one file per area
- `src/components/ui/`: `Select`, `DateField`, `Stepper` (shadcn / 21st.dev patterns in the tool-board look). `src/components/bits/`: React Bits sources (`CountUp`, `ClickSpark`, `Folder`)
- `src/transition.ts`: the shared name that lets a drawing travel between pages
- `src/pages/`: Board `/`, Recent `/recent`, Ask `/ask`, ItemFormPages `/items/new` and `/items/:id/edit`, ItemPage `/items/:id`, Places `/places`, Timeline `/timeline`, Backup `/backup`, NotFound. `/items` redirects to `/`.

## Owner decision, 2026-12-23: the tool board (replaces Signal)

The approved design is [`mockups/toolboard.html`](mockups/toolboard.html), a standalone file with fictional sample data. `mockups/signal.html` is history only. Binding points:

- Benchlog is about what you own. Every item hangs as a drawing on a painted tool board, grouped by kind.
- Tags show the name and the main spec only. No price on tags.
- Warranty is a minor detail: nothing about it on the main screen. It stays on the item page and in ask answers.
- Keep the plug-and-socket logo, the drawings, the on-screen Add flow and ask search. Dark mode is off by default, via `html[data-scheme]`.
- The mockup has no Places, Timeline or Backup screens. Keep all three; the owner asked on 2026-12-23 for Places and Timeline to be built in the tool-board style.
- Plain CSS and inline SVG. (Fonts and libraries: see the 2026-12-24 decision below.)
- Colour is never the only signal. Motion responds to a user action. Respect `prefers-reduced-motion`.
- Copy: plain verbs, active voice, specific errors that say how to fix the problem.
- Responsive down to 390 px wide, with visible keyboard focus.

## Owner decision, 2026-12-24: type, motion and controls

- Bricolage Grotesque for headings, Onest for text: the earlier pair looked jittery on Windows.
- Use the full window width. Boards share each line by how much hangs on them.
- Use React Bits and 21st.dev components, restyled to the tool board, and Tailwind v4 where it helps. No plain browser dropdowns or date pickers.
- Page changes, opening and pressing are animated, and drawings travel between pages.
- The matching sign-in page is the `bencho` theme in `shahgul-infrastructure` `compose/tinyauth/ui/`.
- Merged to `main` on 2026-12-24.

## Owner decision, 2026-12-24: folders and drawings

- Two or more of a kind (three for laptops, tablets and screens) hang as one folder (React Bits `Folder`, `components/bits/`), one folder per kind (`folders.ts`); up to four fan out; more unfold onto their board (owner, 2026-12-24: no pop-up list).
- TVs and monitors are different kinds with different drawings. Phones and tablets differ by make (`art/drawing.ts`, never stored).
- Tags fit their text; they do not stretch to their neighbours.
- Filtering the board hides what does not match, and shows a "Showing …, Clear" chip beside the filters, so the board does not move when it appears. Filters that match nothing have no button. No faded outlines and no explanatory sentence.
- The owner mostly uses a phone. There the board is three across with drawings at one height, and a folder unfolds onto its board; wide screens fan up to four papers out.

## Owner decision, 2026-12-24: play on the board

- Hold a drawing or folder to lift it: it swings while dragged and hangs where dropped, within its own board. Held still and let go, a drawing shows a quick look with lend and move controls; a folder opens. A swipe still scrolls, and a tap still opens.
- Keyboard: Space on a drawing opens the quick look, which has Move earlier and Move later.

## Gotchas already hit

- `useEffect` callbacks must not return a value: use a block body, not an arrow expression.
- Import fontsource weights without the `.css` suffix (`@fontsource/big-shoulders-display/700`); `src/fonts.d.ts` declares the module.
- Chrome blocks opening `data:` URLs in a new tab, so images open in the lightbox `<dialog>` and PDFs use a `download` link.
- Element defaults live in `@layer base`, so Tailwind utilities can override them. Other rules in the CSS files are unlayered and beat utilities.
- A `view-transition-name` must be unique on a page, or the whole transition is skipped.
- Don't reuse short class names across components (`.left` once collided with `.actions.left`).
- The app uses real URLs, so the server must fall back to `index.html` (see README).

## Sync (approved, built and deployed 2026-12-24; automatic since the same day)

The server is in [`../server`](../server/README.md) with its own tests (`npm test`, `npm run typecheck`). Rules:

- Sync is automatic (owner, 2026-12-24): it turns on for a signed-in browser and an open, visible page asks for changes every 15 s. There is no manual sync button. A browser holding items asks before its first upload. An expired sign-in never turns sync off; only "Turn off sync", import and erase do (`stopped`).
- Merging is per field, an edit beats a delete, deletes are soft, the server assigns tags.
- Only an explicit item delete is sent. "Erase everything" and "Import" turn sync off in that browser and delete nothing on the server.
- The agent token can only search and add.

Known limits: two tabs open on one browser do not share sync state; a create whose reply is lost can come back after being removed; in production Tinyauth signs people in (no app password).

## Roadmap

The to-do list is in [`README.md`](README.md#roadmap). Keep it there only.

Data contains serial numbers and invoices. Keep the repo private and never commit exported backups.
