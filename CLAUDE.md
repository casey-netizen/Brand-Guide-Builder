# Brand Guide Builder — notes for Claude

- Owner: Brand Storey Studio (Casey), a brand designer and not a developer. Explain decisions in plain English, keep costs near $0, and don't add unrequested features.
- Read `docs/ARCHITECTURE.md` before changing data or storage. Model: `src/lib/model/types.ts`. All writes: `src/lib/store/actions.ts`. All reads: `useDatabase()` + `src/lib/store/selectors.ts`.
- Styling is plain CSS with tokens (`src/styles/*.css`). There's no Tailwind. Guide styles are scoped under `.guide` and use container queries.
- Never show controls that pretend to work. Unbuilt features are disabled and labelled with their phase.
- Uptempo Entertainment content is DEMO. Don't invent Uptempo's real colors, fonts, logos or strategy.
- Phase 1 storage is localStorage (prototype only). Next up is Phase 2: Supabase DB, auth, private storage, uploads, ZIP.
- Checks: `npm run typecheck`. Browser workflow tests: see `test/README.md`.
