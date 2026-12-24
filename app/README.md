# Bencho

A catalogue of everything you own: laptops, phones, PC parts, cameras, chargers, the drawer full of cables and the appliances at home. Each one hangs as a drawing on a painted tool board, with a tag showing its name and main spec.

## Pages

| Route | What it does |
| --- | --- |
| `/` | The board: every item by group, filtered by how you use it and who has it, with a "Showing …" chip beside the filters; two or more of a kind share a folder (three for laptops, tablets and screens). A folder of up to four fans out on a wide screen; otherwise it unfolds onto its board. Hold a drawing to swing it, move it or take a quick look. Three across on a phone |
| `/recent` | Purchases by year, with spend by month (the chart sits to the right on wide screens) |
| `/ask` | Search that answers: where something is, what it cost, whether it is covered (also `Ctrl+K` or `/`) |
| `/items/new` | Type what you bought and the drawing follows, with one-tap answers; "Save and add another" for a batch |
| `/items/:id` | Item page: facts, notes, photos and invoices |
| `/items/:id/edit` | Edit an item |
| `/places` | What is kept where |
| `/timeline` | Fill in warranties one tap at a time, then see them grouped: ending soon, covered, ended |
| `/backup` | Sync, export JSON or CSV, import a backup, load examples, erase everything |

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # production build in dist/
```

## Deploy

For sync and agent access, run the server in [`../server`](../server/README.md), which also serves the built app. Production is `https://bencho.shahgul.com`.

Without it the app is a static single-page app with real URLs, so the host must serve `index.html` for unknown paths.

## Data

The working copy lives in your browser (IndexedDB), so it works offline. Without signing in to sync, nothing leaves your device. Signed in, items and attachments are also stored in the database on your server. Sync is automatic: it turns on for a signed-in browser (after asking, if the browser already holds items), an open page checks for changes every 15 seconds, and changes made offline or after an expired sign-in go up later. "Turn off sync" on the Sync page stops it. Backups include serial numbers and invoices, so keep them out of public repos.

## Roadmap

Agreed with the owner on 2026-12-24. Bencho is for everything they own, not only what plugs in. Ticked items are built.

In order:

- [x] Item status: owned, lent, sold, given away, lost, binned, with date, person and sale price. A lent item shows as an empty hook, and the board filters by who has a thing
- [ ] Boards beyond electronics, one at a time: furniture, tools, bags and wearables, vehicles, documents. Appliances are built: a Home appliances board, with drawings for them and for watches, batteries and game controllers. Kind, board and drawing are still not separate fields: things saved as `box` are recognised by their name (`src/art/drawing.ts`)
- [ ] Installable PWA with quick capture (photo, name, place; finish later), with compressed photos (files over 4 MB are refused today)
- [ ] Dates that matter and reminders: warranty, AC service, filters, insurance, PUC, return window; a private calendar feed
- [ ] Service and repair history per item, with cost and bill
- [ ] Links and kits: charger to laptop, lens to camera, parts to a PC
- [ ] Nested places, and QR labels that open a container or an item
- [ ] Home record for insurance: printable list by room with photos, serials and values
- [ ] Device scan: a script that reads a PC's hardware and proposes items

Ideas from a second review (Claude Opus):

- [ ] Wishlist drawn as empty outlines on the board; buying one fills it
- [ ] "Walk the room": a yearly still here / moved / gone check that records when each thing was last seen
- [ ] Packing boards: save a set such as a photo trip and tick it off both ways

Also open:

- [x] Update Vite past 8.3.6 (now 8.4.6), which fixes a critical flaw in the dev server
- [ ] Ask searches notes
- [ ] Agent add can attach invoices
- [ ] Invoice auto-fill and PC build questions (AI, optional; manual entry stays complete)

Data model changes these need: several warranties per item with their own start and provider, a few fields per kind (size, material, registration number), splitting a quantity into single units, acquisition type (bought, gift, inherited) and attachments stored apart from the item with thumbnails.

Not planned: grocery, medicine or consumable stock; estimated resale value or depreciation; budgets and EMIs (the finance app); a second Android share target (Capture can send to Bencho); scans of Aadhaar, passport or PAN; family accounts; price tracking or retailer scraping; AI as the only way to do anything.

## Design

The tool board: enamel-painted pegboards, one dark ink outline, swing tags. Type is Bricolage Grotesque for headings and Onest for text. The app uses the full window width.

Motion shows what changed: drawings drop onto the board and travel between pages, menu and filter highlights slide, and the logo plugs itself in. Reduced-motion settings turn it off.

## Built with

Vite, React and TypeScript, with plain CSS and Tailwind v4 (no preflight). `radix-ui` and `react-day-picker` for the dropdown and calendar, `motion` for movement, and three [React Bits](https://reactbits.dev) components in `src/components/bits/` (MIT + Commons Clause).
