# Phase 2 setup checklist (Casey)

About 20 minutes. Everything here is on free plans.

## 1. GitHub (where the code lives)
1. Sign in at github.com (or create a free account).
2. Create a new repository: **Private**, named `brand-guide-builder`. Leave "Add a README" unchecked.
3. Tell Claude your GitHub username and the repository name.

## 2. Supabase (database, login, file storage)
1. Sign in at supabase.com and create a **New project**.
   - Name: `brand-guide-builder`
   - Database password: generate a strong one and save it in your password manager. Claude never needs it.
   - Region: **East US** (closest to Detroit).
2. When the project is ready, open **SQL Editor → New query**, paste everything in `supabase/migrations/0001_init.sql`, and press **Run**. You should see "Success. No rows returned."
3. **Authentication → Sign In / Providers → Email**: keep Email on. Turn **off** "Allow new users to sign up" *after* you've signed in once (step 4 in Netlify below), so nobody else can create a login.
4. **Project Settings → API**: send Claude the **Project URL** and the **anon / publishable key**. Both are safe to share; the database rules protect your data.
   - Do **not** send the `service_role` key to anyone. If a later step needs it, you'll paste it straight into Netlify.

## 3. Netlify (the live app)
Claude will send the exact settings once the code is on GitHub. In short:
1. **Add new project → Import from Git → GitHub**, pick `brand-guide-builder`.
2. Add the environment variables Claude gives you (Supabase URL and anon key).
3. Deploy, open the site, sign in with your email link.
4. In Supabase **Authentication → URL Configuration**, add the Netlify address as the Site URL so login links point to the right place.

## Free-plan limits to know
- Supabase: 500 MB database, **1 GB file storage**, 5 GB downloads a month, and projects **pause after a week of no activity** (one click to wake). No automatic backups, so download a backup from Settings now and then.
- Netlify: 300 credits a month; if they run out the site pauses until next month. Files load from Supabase, not Netlify, so normal use stays well under.
