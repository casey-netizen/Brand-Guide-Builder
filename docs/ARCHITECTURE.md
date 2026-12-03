# Architecture notes

These are the decisions made in Phase 1 and how later phases connect to them. Read this before starting Phase 2.

## Stack

| Piece | Choice | Why |
|---|---|---|
| App | React + TypeScript, pages laid out the Next.js way (`src/app`) | The live site is built by `scripts/build-site.mjs` (esbuild) into plain static files with a small router (`src/site/router.tsx`) standing in for `next/link` and `next/navigation`. Cloudflare serves static files free with no request limit; a Next.js server build would need paid-tier or metered hosting. `next dev` still works for local work. |
| Styling | Plain CSS with design tokens (CSS variables) | Each client guide restyles itself from brand data at runtime, and CSS variables do that natively. This also avoids the generic look of a component kit and keeps dependencies low. Replaces Tailwind/shadcn from the original spec. |
| Responsiveness | CSS **container queries** | The same guide markup adapts to the editor canvas, the device preview frame and the full page. |
| Drag & drop | Native HTML drag events + a "⋯" menu (Move up/down) + Alt+↑/↓ | No dependency, and every reorder has a keyboard path. dnd-kit can be added if touch reordering becomes important. |
| Persistence | Online: Supabase (Postgres + RLS) via its REST API, no client library. Without Supabase settings: `localStorage` (tests, demo). | See "Online storage" below. |
| Hosting | Cloudflare Workers static assets (`wrangler.jsonc`, SPA fallback), built from GitHub on every push | Free; no server code runs. |
| Fonts | Google Fonts by family name | Free and web-licensed. Commercial fonts need web licences and self-hosting (Phase 2+). |

Runtime dependencies: `react`, `react-dom` (plus `next` for local dev). Build tools: `esbuild`, `wrangler`.

## Data model

`src/lib/model/types.ts` defines one collection per future table:

```
Studio ─┬─ StudioUser                (unused until auth)
        └─ Brand ─┬─ BrandColor        (hex is canonical; RGB derived; CMYK + Pantone coated/uncoated by hand)
                  ├─ BrandTypeface     (family, weights, source, licence flag)
                  ├─ BrandAsset        (one design: folder + many AssetFiles)
                  │    └─ AssetFile    (one color version × one format; its own source + storage + ZIP path)
                  └─ Guide (draft) ─┬─ GuideSection ── ContentBlock
                                    ├─ GuidePublication  (Phase 4 snapshot)
                                    └─ ShareLink         (Phase 4 token + password hash)
```

Rules the code follows:
- **Sections and blocks reference brand data by id**: `PaletteBlock.colorIds`, `ImageBlock.assetId`, `GuideTheme.accentColorId`, `StrategyBlock.field`. They never copy values, so changing a HEX updates every section.
- **One asset, many uses.** Assets live once in `brandAssets`. Logo sets, galleries, images, backgrounds and the download library all point to the same record. "Used in" on the Assets screen is calculated from those references.
- **Deleting brand data cleans up references** (`actions.ts`). Removing a color resets backgrounds and theme slots that used it.
- **Assets mirror the studio's Drive delivery.** A `BrandAsset` is one design (e.g. "Primary Logo") with a `folder` ("Logos/Primary Logos") and many `AssetFile`s, one per color version and format. Each file keeps its delivery `path`: PNGs in the folder, SVGs in `Vector Files/`. The guide shows one card per design with a version picker. **Download all**, folder downloads and per-design downloads build a ZIP in the browser (`lib/zip.ts`, no dependency) that reproduces those paths under "<Brand> Brand Assets/". Phase 3 Drive import should parse filenames like `"<Brand> <Design> <Version> Logo.png"` and the `Vector Files` subfolder to group files into designs automatically.
- **`file.source` vs `file.stored`.** *Source* is where the original came from (bundled, upload, or Google Drive file id). *File* is where the app-managed copy lives (bundled URL, or a storage bucket/path). Phase 3 fills `source` with Drive references and keeps Drive as the source of truth.
- **Older saves are upgraded on load** (`store/migrate.ts`): single-file assets become one-file designs, Pantone splits into coated/uncoated, Values blocks are removed (folded into Brand Pillars).
- **Client filtering happens in one place:** `toClientBundle()` in `selectors.ts` removes hidden sections and unpublished assets before rendering. In Phase 4 the same function produces the published snapshot on the server.

All writes go through `src/lib/store/actions.ts`, and all reads through `useDatabase()` plus `selectors.ts`. Phase 2 can replace `store.ts` with a Supabase-backed repository without rewriting screens.

## Online storage (Phase 2)

- `src/lib/cloud/config.ts`: Supabase URL and publishable key, injected at build time from `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Missing → browser-only mode. The build refuses secret keys.
- `src/lib/cloud/auth.ts`: email-link sign-in (`/auth/v1/otp` with `create_user: false`), session from the link's `#access_token…` return, kept in localStorage and renewed with the refresh token. Shared across tabs.
- `src/lib/cloud/sync.ts`: the in-memory `Database` is split into one `studios` row (studio + `applied` upgrades) and one `brands` row per brand (all of that brand's records in `data`). Saves send only changed rows. Brand updates are conditional on `version` (optimistic locking); a mismatch stops saving and tells you to reload, so nothing is silently overwritten.
- `src/lib/store/store.ts` chooses the mode. Online, edits are also broadcast to other open windows (BroadcastChannel) so the Preview stays live.
- `src/components/auth/AuthGate.tsx` wraps the whole app: sign-in screen → "opening your studio" → app.
- Security comes from row-level security in `supabase/migrations/0001_init.sql`, not from the front end.
- Tests: `test/cloud.mjs` runs the online flows against `test/fake-supabase.mjs` and `test/fake-files.mjs`.

## File storage (Phase 2)

- Files live in Cloudflare R2 (bucket `brand-guide-files`): 10 GB free, then about $0.015/GB a month; downloads are free. Google Drive stays the studio's working archive (Phase 3 imports from it).
- `worker/handler.js` is the only server code. It runs for `/api/*` and `/f/*` (everything else is static files): `PUT/DELETE /api/files/<key>` (signed in, own studio only, checked by asking Supabase which studio the session owns), `GET /api/usage`, `GET /f/<key>`. Files are served with a sandboxing CSP so an uploaded SVG can't run script.
- Keys: `s/<studio uuid>/<public|private>/<random 128-bit>/<file name>`. Public files are readable by exact address only (unguessable). The client view only includes addresses it should: `toClientBundle` drops font files the licence doesn't allow, unshared licence documents and hidden library items (collage images are passed separately as `pageImages`, shown but never offered as downloads). Phase 4 snapshots must keep doing this.
- `worker/config.generated.js` is written by `npm run build` from the same build variables (public values only).
- Client side: `src/lib/cloud/files.ts` (upload, delete, usage, photo optimization to ≤2400 px WebP), `src/lib/uploads.ts` (grouping files into library items by name; vector files into `Vector Files/`), `src/components/ui/UploadButton.tsx`. Uploads are disabled in browser-only mode.

## Publishing (Phase 4)
- **Client links are the brand's name:** `/<brand-slug>` for the Brand Guide and `/<brand-slug>/bite` for the Bite Guide (`src/site/main.tsx` sends these to `PublishedGuidePage`, outside the sign-in screen). Names the app uses itself (`studio`, `api`, `f`, …) are reserved in `src/lib/site.ts`, so no brand can take them.
- **Publishing stores a frozen copy** (`makeSnapshot` in `src/lib/cloud/publish.ts`: the client bundle, with "Last updated" set to the publish date) in R2 under `p/<slug>/<kind>/v/<n>.json`, stored exactly as sent. `meta.json` beside it holds the owner studio, the version list, which version is live, whether the link is on, and the optional password (PBKDF2 hash + salt only). Server code: `worker/publish.js`.
- **Opening a guide never touches Supabase**, so links keep working if the database is paused. Only publishing and the studio's link controls need a sign-in.
- **Passwords are optional.** When set, `/api/g/…` refuses the copy until the right password is entered; the device then gets a 30-day cookie. Changing or removing the password signs every device out.
- **Shared font licences** are private files; a published guide lists the ones it may hand out, and `/f/…?g=<slug>/<kind>` serves only those, only while the link is on and unlocked.
- **View counts** are a small counter per guide (`views.json`). The studio's "Open" button adds `?preview=1`, which isn't counted.
- **Link previews** (iMessage, Slack, email): the worker runs first for every page (`run_worker_first` in `wrangler.jsonc`, skipping the app's own files) and adds `og:` tags to a published guide's page: "Brand Guide for <client> by <studio>". The Brand Guide's image is drawn in the browser at publish time from the same recipe as the brand card (`src/lib/brand-card.ts`) and stored as `p/<slug>/brand/preview.png`; the Bite Guide uses `public/studio-assets/bite-link-preview.jpg`.
- Renaming a brand's link name moves its link: publish again at the new name; the old address stops working.

## Rendering

`components/guide/` renders a guide from a `BrandBundle`:
- `theme.ts` turns brand data into CSS variables, including automatic readable text colors per background.
- `GuideView.tsx` contains `SectionView`, which arranges blocks according to the section layout (single, full, two-column, image+text, text+image, grid, gallery), and `GuideDocument` (navigation, scroll-spy, mobile menu).
- `blocks.tsx` has one component per block kind. In `canvas` mode, empty blocks show hints. In `client` mode they disappear.

The PDF generator (Phase 5) should get **its own templates** that read the same `BrandBundle`, not screenshots of these components.

## Known limits and risks for later phases

1. **Security:** nothing is protected in Phase 1, and `/b/[slug]` reads local data. Phase 4 must serve published snapshots from the server, use long random share tokens (never the slug), check passwords server-side, and serve downloads through short-lived signed URLs.
2. **Snapshot integrity:** if a published guide references an asset that's later replaced, the "frozen" guide changes. Phase 4 should snapshot asset versions or keep superseded files.
3. **Fonts:** commercial or Adobe fonts won't render for clients without a web licence and self-hosted files.
4. **PDF on free hosting:** headless Chrome usually doesn't fit free serverless tiers. Plan on a pure-JS PDF library with dedicated templates.
5. **Free-tier terms:** check commercial-use and inactivity-pause rules for hosting and Supabase before Phase 2 and Phase 6. Don't assume them.
6. **localStorage size:** about 5 MB per site. That's fine for data, but not for files, which is why Phase 1 doesn't offer uploads.

## Phase 2 checklist (suggested)

- Create Postgres tables matching `types.ts`, with `studio_id` on every row and Row Level Security per studio.
- Add Supabase Auth for the studio (single owner account to start).
- Add uploads to a **private** storage bucket, with signed URLs for downloads.
- Generate ZIP downloads on demand (stream, don't store).
- Write a one-time "import my local backup" path so prototype work carries over.
