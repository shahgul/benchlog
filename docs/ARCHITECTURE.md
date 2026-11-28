# Architecture

## Purpose

Benchlog is a personal inventory of electronics (laptops, tablets, monitors, cameras, chargers, cables) with warranty tracking. Each item has an asset tag. Warranty status comes from the purchase date and the warranty length in months. One person uses it in their own browser.

Benchlog is one static single-page app. The browser is the whole runtime: the pages, the warranty math, and the inventory all stay on that device. There is no backend, no worker, no login, and no call to an external service after the page loads. `pc-build/` is notes about a desktop build and is not part of this system.

The hosting edge is whoever serves the Vite `dist/` build. Client routes are real URLs, so that host must fall back to `index.html`. The repo does not configure Cloudflare Pages or an nginx host on OCI; both are documented ways to serve the same static files. There is no auth edge.

## Data flow

```mermaid
flowchart TB
  host["Hosting edge<br/>static Vite dist, index.html fallback, no auth"]

  subgraph device ["This browser"]
    subgraph spa ["Frontend"]
      pages["Pages<br/>Overview, Items, item, Timeline, Places, Backup"]
      store["StoreProvider"]
      warranty["Warranty status<br/>computed on read"]
    end
    idb[("IndexedDB<br/>key benchlog-v1")]
  end

  disk["Local files<br/>JSON backup, CSV, photos, invoices"]

  host -->|"HTML, JS, CSS, bundled fonts"| pages
  pages --> store
  pages --> warranty
  store -->|"load once, write on every change"| idb
  store -->|"JSON or CSV download"| disk
  disk -->|"JSON import replaces the list; photos and invoices as data URLs, 4 MB"| store
```

## Components

- **Hosting edge.** Serves the production build and nothing else. Fonts ship inside the bundle (`@fontsource`), so the app does not call a font host.
- **Pages.** React Router screens under one layout: Overview, the item list and item page, new and edit, Timeline, Places, and Backup. Item-list filters live in the URL. The pages read and write through the store.
- **StoreProvider.** The only data API. Create and update assign the next asset tag from `nextTag`. Remove, replace-all, add-many, and clear all write the same `{ items, nextTag }` record.
- **Warranty status.** Purchase date and warranty length become active, soon (30 days or fewer), expired, or none. The result is not stored. The CSV export uses the same calculation for the end date.
- **IndexedDB.** `idb-keyval` keeps that one record under `benchlog-v1`. Photos and invoices sit on the item as data URLs. They are not a second store.
- **Local files.** A JSON download is the full backup, attachments included, and importing one replaces the list. CSV is the spreadsheet copy and leaves attachments out. A chosen photo or invoice is read in the browser, capped at 4 MB, and saved with the item.

## Where data is stored

The store writes one record, `{ items, nextTag }`, to IndexedDB under the key `benchlog-v1` (`app/src/store.tsx`). Photos and invoices are data URLs on the item; the form refuses a file over 4 MB. A JSON download is that record, attachments included. CSV is the same list without attachments. Importing a JSON backup replaces the IndexedDB record. No server keeps a copy.

## External services

None after the page loads. Fonts ship in the bundle (`@fontsource`). The only outside piece is the static host that serves `dist/` (Cloudflare Pages or nginx on an OCI VM are documented options; this repo does not configure either).

## Key decisions

- One static app and no login: the inventory stays in the browser, and there is no backend to authenticate.
- Warranty status is computed on read and is not stored. The CSV export uses the same calculation for the end date.
- Attachments live on the item as data URLs, so the single IndexedDB record is the whole backup.
- Nothing here is a second deployable, so one picture covers the context and the containers. A Structurizr workspace (`docs/architecture/workspace.dsl`) would only earn its place if a real second service shipped, such as the sync API still on the roadmap, and the picture needed a context view and a container view. Until then Mermaid stays the diagram.
