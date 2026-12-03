# Development tests

These scripts were used to check the Phase 1 prototype in a real browser. They bundle the live site's entry (`src/site/main.tsx`) with the same router the live site uses, and drive the app with Playwright.

```bash
npm i -D esbuild playwright && npx playwright install chromium   # one-time, optional
node test/harness/build.mjs --serve      # serves the harness on http://localhost:4317
node test/workflows.mjs                  # 27 end-to-end checks (in another terminal)
node test/screens.mjs                    # screenshots of every screen → test/screenshots/
node test/cloud.mjs                      # online mode: sign-in, saving, conflicts, uploads (fake Supabase + R2)
node test/naming.mjs                     # how file names become logos and color versions
```

`workflows.mjs` covers the Phase 1 acceptance criteria: open the dashboard and brand, add, rename, drag-reorder, duplicate, delete and hide sections, edit text and layouts, change the theme, change a HEX and see it update everywhere, hide an asset, save and reload, view the client guide (hidden content absent), copy a HEX, download a real file, section navigation, phone menu, create a brand, and reset.
