# Phase 2 setup checklist (Casey)

About 15 minutes. Everything here is on free plans.

Done already: GitHub repository, Supabase project, database script (`0001_init.sql`), Cloudflare account.

## 1. Supabase: create your login
1. **Authentication → Users → Add user → Create new user.**
   - Email: the address you'll sign in with.
   - Password: anything long. You'll never use it, since you sign in by email link.
   - Tick **Auto Confirm User**, then **Create user**.
2. **Authentication → Sign In / Providers → Email**: keep Email on, and turn **off** "Allow new users to sign up". The app only sends links to people who already have a login, but this closes the door completely.

## 2. Cloudflare: put the app online
1. **Workers & Pages → Create → Import a repository.** Connect GitHub if asked and pick **casey-netizen/Brand-Guide-Builder**.
2. Settings:
   - Project name: `brand-guide-builder`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy` (the default)
3. Add two build variables. During setup they're under **Advanced settings → Build variables**; after the first deploy they're under **Settings → Build → Build Variables and Secrets** (not the separate "Variables and Secrets" section, which only applies while the app runs). Change them later and the next build picks them up.

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://cjvmisopgywzgctfdhfm.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your **publishable** key (starts `sb_publishable_`) |

   Never paste the `service_role` or `sb_secret_` key here. The build refuses to run if you do.
4. **Deploy.** When it's done, Cloudflare shows your address, something like `https://brand-guide-builder.<your-name>.workers.dev`. Copy it.

## 3. Supabase: point sign-in links at your address
**Authentication → URL Configuration**
- **Site URL**: your Cloudflare address.
- **Redirect URLs → Add URL**: your address followed by `/**`, e.g. `https://brand-guide-builder.<your-name>.workers.dev/**`.

## 4. First sign-in
1. Open your address, type your email, and press **Email me a sign-in link**.
2. Open the link on the same device. You'll land in your studio, signed in.
3. The first time, the studio starts with the Uptempo sample. To bring your prototype work across: open the old demo, go to **Settings → Download backup**, then in the new app go to **Settings → Restore from backup**.

From then on, every push to GitHub rebuilds the site automatically.

## 5. File storage (Cloudflare R2)
1. In Cloudflare: **Storage & databases → R2 object storage**, and enable R2 (add a card; it's free up to 10 GB).
2. Tell Claude. The bucket (`brand-guide-files`) is created from here, and the next build connects it.

## Free-plan limits to know
- **Cloudflare**: the app is plain files, which Cloudflare serves free with no request limit. Builds: 3,000 minutes a month, and each build takes about a minute.
- **Cloudflare R2 (files)**: 10 GB free, then about $0.015 per GB a month. Client downloads are always free.
- **Supabase**: 500 MB database (text and settings only; files live in R2), 5 GB downloads a month. Projects **pause after a week of no activity** (one click to wake). No automatic backups, so download one from Settings now and then.
- **Sign-in emails**: Supabase's built-in email sender only allows a few emails an hour. That's fine for one person, since you stay signed in until you sign out. If you ever need more, connect your own email sender in Supabase.
