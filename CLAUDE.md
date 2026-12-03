# Brand Guide Builder — notes for Claude

- Owner: Brand Storey Studio (Casey), a brand designer and not a developer. Explain decisions in plain English, keep costs near $0, and don't add unrequested features.
- Read `docs/ARCHITECTURE.md` before changing data or storage. Model: `src/lib/model/types.ts`. All writes: `src/lib/store/actions.ts`. All reads: `useDatabase()` + `src/lib/store/selectors.ts`.
- Styling is plain CSS with tokens (`src/styles/*.css`). There's no Tailwind. Guide styles are scoped under `.guide` and use container queries.
- Never show controls that pretend to work. Unbuilt features are disabled and labelled with their phase.
- Uptempo Entertainment is a real client now (Dec 3): its online data is approved, not demo. The bundled seed in `src/lib/model/seed.ts` is still demo content. Never invent client brand data.
- Online: Supabase (data, email-link sign-in), Cloudflare (site + worker, R2 files). Client links: guides.brandingwithbite.com/<brand> and /<brand>/bite. Without Supabase settings the app runs browser-only (localStorage) for tests.
- Checks: `npm run typecheck`. Browser workflow tests: see `test/README.md`.
