# Brand Guide Builder

**Brand Storey Studio** · Phase 1: interactive local prototype

This app lets you build interactive brand guides and preview them the way a client would see them. Phase 1 runs entirely on your own computer, with no accounts, API keys or paid services.

---

## Run it on your Mac

You only need to do steps 1–3 once.

1. **Install Node.js (free).** Go to <https://nodejs.org>, download the **LTS** installer for macOS and run it. To check it worked, open the **Terminal** app and type `node -v`. You should see `v20` or higher.
2. **Put this folder somewhere sensible**, for example `Documents/brand-guide-builder`.
3. **Install the app's building blocks.** In Terminal, go to the folder and install:
   ```bash
   cd ~/Documents/brand-guide-builder
   npm install
   ```
   This downloads Next.js and React (about 1–2 minutes the first time).
4. **Start the app:**
   ```bash
   npm run dev
   ```
5. Open **<http://localhost:3000>** in your browser. To stop the app, press `Ctrl + C` in Terminal.

Next time, just repeat steps 4 and 5. Before showing it to anyone else, you can also run `npm run typecheck` to check the code for errors.

---

## What to try

| Where | What you can do |
|---|---|
| **Brands** (`/studio`) | See all brands; create a new one (name, URL slug, industry). |
| **Overview** | Brand settings, quick links, what's coming in later phases. Delete brand. |
| **Brand Data** | Colors (HEX → RGB is automatic; CMYK/Pantone optional), typefaces (Google Fonts load by name), strategy text. **Change a color here and every section using it updates.** |
| **Assets** | Folder tree that mirrors your Drive delivery. Each design (logo, icon, pattern) holds all its color versions in SVG + PNG. Rename versions, set folders, show or hide from clients. |
| **Guide Editor** | Add, rename, hide, duplicate, delete and **drag to reorder** sections. Pick layouts, backgrounds, spacing and alignment. Add, edit and reorder blocks. Set the guide theme (fonts, colors, corners, navigation). Switch the canvas width between desktop, tablet and phone. |
| **Preview** | The real client page in a desktop, tablet or phone frame. |
| **Client view** (`/b/uptempo-entertainment`) | Section navigation, one-click color copy (HEX, RGB, CMYK, Pantone C/U), logo cards with color-version picker, icon grid, and an Asset Library with folders and **Download all** (ZIP). |
| **Settings** | Download a backup, restore one, or reset to the sample data. |

Everything saves automatically. The dot next to "Saved in this browser" in the top right shows the save status.

---

## What's real and what's temporary

**Working now**
- The full editing loop: brand data → sections and blocks → live canvas → client guide.
- Brand data in one place: colors, fonts and strategy are referenced from sections, never copied into them.
- Each asset is a single record used in both guide sections and the download library. Hidden assets are removed from the client page entirely.
- Real file downloads, plus ZIPs built in the browser (Download all, per folder, per design) that keep the delivery folder structure.
- Responsive client guide with keyboard focus states, readable automatic text colors and a phone menu.

**Temporary (prototype only)**
- **Storage is this browser only** (localStorage). Other browsers and computers won't see your work, and clearing site data erases it, so use **Settings → Download backup**.
- **The client link isn't private.** `/b/[slug]` shows the draft from *your* browser. Real sharing (private tokens, passwords, published snapshots) is Phase 4.
- **No uploads yet.** The asset library holds bundled sample files. The Upload and Drive buttons are visibly disabled.
- **Uptempo content is demo content.** Colors, fonts, logos and copy are placeholders, labelled as such, and are not Uptempo's approved identity.
- PDF export and publishing are shown as greyed-out "Phase 4/5" tabs. They aren't built yet.

---

## Project layout

```
src/
  app/                    Routes (Next.js App Router). Thin files that load screens.
    studio/…              Studio dashboard and brand workspace
    b/[slug]/             Client-facing guide
  components/
    studio/               Dashboard, workspace, overview, brand data, assets, settings, preview
    editor/               Guide editor: section list, inspector, block editors
    guide/                Guide renderer shared by the editor canvas and the client page
    ui/                   Buttons, fields, modal, menu, toast, icons
  lib/
    model/types.ts        The data model (mirrors future database tables)
    model/templates.ts    Section types, layouts and block defaults
    model/seed.ts         Uptempo demo data
    store/                Local storage, actions (all writes), selectors (all reads)
  styles/                 studio.css (design tokens), guide.css (themed guide), editor.css
public/demo-assets/       Bundled sample files (labelled DEMO)
docs/ARCHITECTURE.md      Decisions, data model, and how later phases plug in
test/                     Browser workflow tests used during development
```

## Tests

The `test/` folder has the automated checks run during development: a browser harness and 31 end-to-end workflow checks covering the Phase 1 acceptance criteria. They need `esbuild` and `playwright`, which aren't included in this project to keep it lightweight. See `test/README.md`.
