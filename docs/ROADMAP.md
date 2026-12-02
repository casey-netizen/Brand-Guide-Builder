# Brand Guide Builder — Roadmap

Last updated: December 1, 2026. Phase 1 (local prototype) is complete, plus Bite Guides.

## Done in Phase 1 (recent additions)
- **Logo rules block** (Logo section): a clear space diagram drawn from the real logo file, minimum print and screen sizes (the screen size is shown at actual size), and a misuse grid. Every misuse example is drawn from the actual logo: stretch, rotate, recolor, effects, outline, busy background, low contrast and crowding. You can also add your own example image.
- **Color pairings block** (below the palettes): either Automatic (every readable combination from the main palette) or hand-picked pairs, each with a WCAG rating, contrast ratio and a plain-English verdict. There's an optional "combinations to avoid" list.
- **Type hierarchy block** (above the fonts): levels from Headline 1 to Label. Each level has its typeface, weight, size, leading, tracking (in 1/1000 em) and an all-caps setting. Large sizes step down on phones.
- **"Last updated on …"** at the top of the Welcome section. It shows the last saved date for now; once publishing exists (Phase 4) it will show the last published date.
- **Main palette** shown larger. Secondary palettes sit two per row on desktop.
- **Studio name and website** can be changed in Settings. Every guide's "Prepared by …" credit follows them and links to the website.
- **Color pairings show accessible combinations only**, sorted with "Use anytime" (4.5:1 or higher) first, then "Headlines & large text only" (3:1 to 4.5:1). Low-contrast pairs are never shown, and there's a one-line explanation of contrast ratio.
- **Typography** now has "Text styles" and "Fonts" headings. Room is reserved next to "Fonts" for a "Download all" button.
- **Icons come before Imagery.** Default section headings are in plain language (e.g. "Your brand colors and how to use them"), and the section name stays as the small eyebrow above.
- The clear space diagram sits on the left. The guide web address is kept in one setting (`src/lib/site.ts`, later an environment variable).

## Bite Guides (done in the prototype, Nov 29)
- Every brand can have a **Bite Guide** (in Brand Storey Studio's look) and a **Brand Guide** (in the client's look). They share brand data, so Brand Core is typed once.
- **Bite Guide pages:**
  - Cover
  - Brand With Bite (studio template)
  - Contents
  - Where You Are Now (story and goals)
  - Brand Core
  - Client Journey (table)
  - Systems
  - Visibility & Growth
  - Competitor Landscape (your take on the left, a collage of up to 10 competitor images with notes on the right)
  - Creative Direction (any number: reasoning on the left, a moodboard collage on the right with the direction's palette as a strip down the edge)
  - Compare the Directions (built automatically from the direction pages, plus a "best if…" line for each)
  - Let's Make It Happen (packages from the studio template, adjusted per client)
  - Closing (studio template)
- **New building blocks:** labeled items (rows, columns or tiles), tables, the Bite cover, studio pages, contents and packages.
- **Brand Core additions:** "If your brand were a person" and a featured signature line. Core Messaging is now Brand Pillars in both guides.
- **"Why this matters" notes:** tap to open in the web guide, and gathered on a final "The Whys" page in the PDF. The wording is edited once in Settings.
- **Collages (Nov 30):** up to 10 images that always fill their half of the page. The grid rearranges itself as images are added; any image can be made wider or taller, and images are dragged to reorder. White note boxes are dragged anywhere on the collage and resized from their corner. Note positions are stored as percentages, so they land in the same place on screen and in the PDF, and on phones the collage scales as one piece.
- **Page look (Nov 30):** only the cover, Brand With Bite and closing pages use the studio's colors, collage backgrounds, logo, Grunge and Expert fonts. Every other page is black and white with a thin black rule down the left edge, so clients can picture their own branding (and it saves ink).
- **Same side menu on both guides.** Direction pages are listed by name in the menu and on the Contents page.
- **Overview:** two project stages, Bite Guide then Brand Guide. Each shows Not started or In progress automatically, and you mark it complete (dated, and undoable). Below them, "What's been added" leads with anything that might be missing, then lists what's in, Strategy first, with thumbnails. Brand settings are unchanged.
- **Dashboard tiles (Dec 1):** black until the brand has Brand Guide colors (direction palettes don't count), then the main color with the palette along the bottom and the primary logo.
- **Copy for Moxie (Dec 1):** on Let's Make It Happen in the editor, a button per package copies its name, price, summary and deliverables, ready to paste into the Moxie agreement's statement of work. Agreements, contracts and payments stay in Moxie; the platform doesn't track them.
- **Bite Guide headings (Dec 1):** one headline size on every page (one or two lines), descriptions under the headline, all label bubbles the same size, and labeled rows stacked (label above its text).
- **Brand Guide (Dec 1):** the "Your Brand Bite" chapter page is gone; "If your brand were a person" has an editable heading, with the signature quote right after it.
- **Studio app look (Dec 1):** Brand Storey Studio's fonts (Raleway, Grunge), colors and logo. Kept in `src/styles/studio-theme.css` plus the logo files, so a rename is a quick swap. The logo shows only while the studio name in Settings matches it.
- **Brand Data is split into Brand Bite (Brand Story, Brand Core, direction palettes for reference) and Brand Guide (colors, typography).** Marketing and sales pages are written in the Bite Guide editor.
- **PDF export (Preview → Export PDF):** landscape letter (11 × 8.5 in), for both guides. Each section starts a new page and continues onto more pages if it's long. Every page has the brand and section name bottom-left and the page number bottom-right; the cover has none. Uses Chrome or Edge's Save as PDF (page footers need a current Chrome or Edge; Safari prints without them).
- **Still to come:**
  - Image uploads straight into collages, for moodboards, competitor screenshots and the client photo (Phase 2)
  - A "Use this direction" button that turns a chosen direction's palette into the Brand Guide palette

## Phase 2 — Backend (next)
- Supabase: database tables with row-level security (each studio can only reach its own data), studio login, and a private storage bucket.
- Uploads: images, logo versions and font/licence files. Licence files are visible to the studio only.
- **Add a version to a selected asset.** In the asset detail panel, drop files in. The variant and format are read from the filename (e.g. "… White Logo.png") and from the `Vector Files/` folder, and you confirm them before anything is saved.
- **Font downloads.** "Download all" next to the Fonts heading zips every font the client is allowed to have. For Google fonts, the server fetches the desktop files automatically (they're open-licensed, so sharing is allowed). For uploaded fonts, files are included only when "files downloadable" is on. Each font card then shows "Download font files". Licence files follow a per-font "share with client" setting (to confirm with Casey). Commercial fonts that can't be shared keep a "Buy a licence" link instead.
- **Duplicate a brand as a template.** Copies the guide's sections, layouts and theme into a new brand. Brand data and files are not copied.
- Import the current local backup into the online database.
- GitHub repository, plus a Netlify deploy of the studio app.

## Phase 3 — Google Drive
- Read-only import from a client's Drive "Brand Assets" folder. Source files are never modified or deleted.

## Phase 4 — Publishing & sharing
- Publishing a guide creates a **snapshot** served as a static page from Netlify. Client links keep working even if Supabase pauses for inactivity.
- **Version history.** Every publish is saved, so you can preview an older version or restore it.
- Private links, with an optional password checked on the server (never in the browser alone).
- The "Last updated" line switches to the last *published* date.
- **View counts.** A tiny counter records page opens (no cookies, no personal data). If Supabase is paused, the guide still loads and only the count is skipped.
- **Client comments.** An optional "Leave feedback" mode on a guide link. Comments are tied to a section and show up in the studio, where you can mark them resolved. They're off by default for each guide.

## Phase 5 — PDF export
- Done in the prototype via the browser's Save as PDF (see Bite Guides above). Later: a one-click server-generated PDF, so clients get an identical file without the print dialog.

## Phase 6 — Deployment & polish
- **Custom domain** for guide links, e.g. `brands.yourstudio.com`. This is the subdomain plan; see below.
- A pass on real phones (client view first), then a lower-priority pass on mobile editing.
- Safari testing.

## Future (planned, not scheduled)
- **Video block**, for logo animations or brand reels. The plan is to embed from Vimeo or YouTube, or to upload a short MP4 to storage, so video bandwidth stays off Netlify's free allowance.
- **Per-client domains**, e.g. `brand.clientsite.com`. Each one needs the client's DNS change, so this is offered case by case.
- A "Back to studio" bar on the client view, visible to you only.

## Domains & a future business rename
- **Guide links:** `brands.<your domain>/b/<brand-slug>`. "Custom domain" and the subdomain plan are the same thing: a subdomain of your own website, pointed at Netlify (free, with automatic HTTPS).
- **Renaming the business:**
  1. Change the studio name in Settings. Every guide footer updates. Swap the logo files and the colors and fonts in `src/styles/studio-theme.css` for the new identity.
  2. Add the new domain in Netlify and set `NEXT_PUBLIC_GUIDE_HOST` to it, then redeploy (a button in Netlify).
  3. Keep the old domain registered and set it to redirect to the new one, so links clients already have keep working. Netlify handles the redirect for free.
  4. Update the sign-in redirect URLs in Supabase.
  - Nothing in the database stores the domain, so no client data has to change.
