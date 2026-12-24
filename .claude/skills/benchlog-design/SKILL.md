---
name: benchlog-design
description: Use when drawing or changing anything seen in Bencho (benchlog) - item drawings, device bodies, folder stickers, tags, board colours, on-screen text - or when checking that a UI change looks right.
---

# Bencho design: drawings, stickers and words

The look is a tool board: things hang as drawings on painted enamel boards with peg holes, each with a paper tag. Read the code before changing it; this file says what the code cannot.

## Drawings

All drawings are in [`app/src/art/stickers.ts`](../../../app/src/art/stickers.ts), the only copy. An entry is `key: [width, height, () => svgString]`, built from its helpers (`r`, `c`, `p`, `flat`, `tube`, `rep`) and palette letters.

- Flat paint, one dark ink outline (`#29233a`, 2.5), round joins, front or three-quarter view, chunky and friendly. 3 to 4 palette colours.
- No gradients, shadows, `<text>`, `<image>`, links, brand logos or copied product art.
- About 100 units wide for a small thing, 150 for medium, 210 for large. Board span 2, 3 or 4 columns to match.
- Behind each drawing hangs its own solid silhouette (`.sil`). It must still read as that object. Cables use the `tube` helper so the silhouette can widen them.
- The body colour must stand out on its board.

**Two different things must differ in outline and in what is drawn, not only in colour.** The owner rejected a TV that looked like a monitor. The monitor is a neck and base with a code window; the TV is wide, on two splayed feet, with a play button.

### When something new appears

Take the first step that fits. Every new item goes through this, whoever adds it.

1. **A drawing already fits** the kind and make (`app/src/kinds.ts`, `VARIANTS`): use it.
2. **The kind exists, the make or model looks different:** start from the closest existing drawing and change its shape, camera layout and colour. Use the colour the owner noted.
3. **Cannot draw it now,** but the kind exists: it hangs with the kind's generic drawing. That is automatic and fine as a fallback; say that a closer one can be drawn.
4. **No drawing fits at all:** draw a new one. Take as inspiration both how the real device is shaped and the existing drawing nearest to it, then redraw it in Bencho's language (the rules above). Never copy product photos, icons from elsewhere or logos. `box` is only a stopgap until that drawing ships, never the finished result.

Show the owner the new drawing before it ships.

### Adding the drawing to the code

- **New kind** (a thing that is not any existing one): add it to `ART`, give it a kind in `app/src/kinds.ts`, and add the key to `ART_KEYS` in `app/src/sync/protocol.ts` (a test compares them). A new category also goes in `CATEGORIES`, `CATEGORY_NAMES` and `CATEGORY_COLOR`. The server must be deployed before it can save the new key. If items are already saved as `box`, add the words that name them to `BOXED` in `app/src/art/drawing.ts`, and give an irregular plural in `app/src/folders.ts`.
- **Another make of an existing kind** (phones, tablets): add it to `VARIANTS`, same size as the kind, and pick it in `app/src/art/drawing.ts` from brand, name or model. It is never stored, so saved items change at once. Tell makes apart by camera layout, shape and colour, not logos.

Lenses differ by form and maker: a zoom (two focal lengths) is long with two rubber rings, a prime is short and wide with a big front glass, and the coloured band follows the maker.

**Nothing the owner has should hang as the plain box.** Before calling design work done, look at the live board (or the owner's real item names) for boxes and for kinds that should folder. Sample items hide both.

## Folders and their stickers

Two or more of a kind hang as one folder (three for laptops, tablets, monitors and TVs), one folder per kind (`app/src/folders.ts`). Up to four fan out as papers on a wide screen; otherwise the folder unfolds onto its board. All cables are one kind. `box` never folders. 

The folder front (`app/src/components/KindFolder.tsx`) carries up to three of its own drawings as die-cut stickers:

- Cut edge follows the drawing's shape: ink (8) under cream `#fff1cc` (5).
- Tilted, slightly overlapping, with a few small sparkles.
- Tall or square drawings sit in a row; wide ones (lenses) two above one.
- **No circle or white panel behind them.** The owner rejected it, and asked for the front to be artful, not blank.

## Phone first

The owner mostly opens Bencho on a phone, so judge every change there first. Below 760 px the board and Places are three across, drawings share one height, and folders unfold onto the board instead of fanning out. Do not add anything that takes a whole row for one thing. On wide screens keep clear space between neighbours without leaving it sparse.

## Colour and type

Tokens are in `app/src/styles/base.css`.

| Board | Paint | Outline and holes |
| --- | --- | --- |
| Computers | `#efc863` | `#cd9f31` |
| Screens and desk | `#a5c9d8` | `#74a2b5` |
| PC parts | `#9cc2a4` | `#6c9b77` |
| Cameras and audio | `#efb09c` | `#cf8269` |
| Power and cables | `#cfc0dc` | `#a18cb5` |
| Home appliances | `#efbccb` | `#cc879d` |

Ink `#29233a`, paper `#fffdf8`, wall `#f3f0ec`. Dark mode dims wall and boards; tags and paper keep dark ink. Headings are Bricolage Grotesque, text is Onest.

## Words

**Tags** show the name and the main spec, nothing else: no price, date or warranty. A tag fits its text and never stretches to match its neighbours.

- **Name:** what the owner would call it, about 24 characters. Drop the shop's marketing: "Surge 3-in-1 Braided Cable", not the full listing title. Keep what tells two units apart.
- **Spec:** the one thing that tells it apart, about 18 characters: `2 TB NVMe`, `27 in, 4K`, `100 W GaN`.
- Fill in `brand`: the phone and tablet bodies are picked from it.

**On screen:** sentence case, plain verbs, active voice. A button says what it does. An error says what went wrong and how to fix it. Colour is never the only signal.

## Check before calling it done

1. `npm test`, `npm run build` and `npm run lint` in `app/`; `npm test` in `server/` if the protocol changed.
2. Run the app with several items of the kinds you touched, including long names and two or more alike.
3. Look at it at 390 px and at a wide desktop, light and dark. Open a folder at both: nothing may run off the screen.
4. Motion responds to a user action and respects `prefers-reduced-motion`.
5. Show the owner a new or changed drawing before it ships.
