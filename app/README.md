# Benchlog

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
| `/backup` | Export JSON or CSV, import a backup, load examples, erase everything |

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # production build in dist/
```

## Deploy

It's a static single-page app that uses real URLs, so the host must serve `index.html` for unknown paths.

**nginx (OCI VM)**

```nginx
location / {
  try_files $uri /index.html;
}
```

**Cloudflare Pages:** add a `public/_redirects` file containing `/* /index.html 200`. Build command `npm run build`, output directory `dist`.

## Data

Everything is stored in your browser (IndexedDB), so it works offline and nothing leaves your device. It also means the data is per browser. Use **Backup** to export a copy. Backups include serial numbers and invoices, so keep them out of public repos.

## Roadmap

- Server and sync, so the list follows you between devices and agents can add items (draft plan in `CLAUDE.md`)
- Installable PWA with warranty expiry notifications
- QR labels that open an item's page when scanned
- Service and repair history per item

## Design

The tool board: enamel-painted pegboards, one dark ink outline, swing tags. Type is Dela Gothic One for headings and Atkinson Hyperlegible for text.
