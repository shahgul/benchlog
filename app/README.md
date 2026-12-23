# Bencho

A catalogue of everything you own that plugs in: laptops, PC parts, cameras, chargers and the drawer full of cables. Each one hangs as a drawing on a painted tool board, with a tag showing its name and main spec.

## Pages

| Route | What it does |
| --- | --- |
| `/` | The board: every item by group, filtered by how you use it |
| `/recent` | This year's purchases by month, with what they cost |
| `/ask` | Search that answers: where something is, what it cost, whether it is covered (also `Ctrl+K` or `/`) |
| `/items/new` | Add an item with a live preview, or "Save and add another" for a batch |
| `/items/:id` | Item page: facts, notes, photos and invoices |
| `/items/:id/edit` | Edit an item |
| `/places` | What is kept where |
| `/timeline` | Every warranty on one line |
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

The working copy lives in your browser (IndexedDB), so it works offline. Without signing in to sync, nothing leaves your device. Signed in, items and attachments are also stored on your server. Backups include serial numbers and invoices, so keep them out of public repos.

## Roadmap

- Installable PWA with warranty expiry notifications
- QR labels that open an item's page when scanned
- Service and repair history per item

## Design

The tool board: enamel-painted pegboards, one dark ink outline, swing tags. Type is Bricolage Grotesque for headings and Onest for text. The app uses the full window width.

Motion shows what changed: drawings drop onto the board and travel between pages, menu and filter highlights slide, and the logo plugs itself in. Reduced-motion settings turn it off.

## Built with

Vite, React and TypeScript, with plain CSS and Tailwind v4 (no preflight). `radix-ui` and `react-day-picker` for the dropdown and calendar, `motion` for movement, and two [React Bits](https://reactbits.dev) components in `src/components/bits/` (MIT + Commons Clause).
