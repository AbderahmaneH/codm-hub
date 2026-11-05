# CODM Hub

A community website for Call of Duty: Mobile players: Gunsmith loadouts (screenshots), a random loadout-code generator, tier list, clans, LFG, clips, tournaments, polls and player profiles, with a dashboard for admins and devs.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Framer Motion · Recharts · Supabase (Auth, Postgres, Storage) · hosted on Vercel.

---

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) → **New project**. Pick a region close to your players.
2. When it's ready, open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and click **Run**.
   This creates every table, the security rules, the storage buckets and a starter weapon list. You can run it again later without losing data.
3. Open **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Never put the `service_role` key in this project. The site doesn't need it.

## 2. Run it on your computer (optional)

```bash
npm install
cp .env.example .env.local   # then paste your URL and anon key into .env.local
npm run dev                  # open http://localhost:3000
```

## 3. Deploy on Vercel

1. Push this folder to a GitHub repository.
2. In [vercel.com](https://vercel.com) → **Add New → Project** → import the repository. Vercel detects Next.js automatically.
3. Under **Environment Variables**, add:
   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your anon public key |
   | `NEXT_PUBLIC_SITE_URL` | your Vercel address, e.g. `https://codm-hub.vercel.app` |
4. Click **Deploy**.

## 4. Point Supabase sign-up emails at your site

In Supabase → **Authentication → URL Configuration**:
- **Site URL:** your Vercel address (e.g. `https://codm-hub.vercel.app`)
- **Redirect URLs:** add `https://codm-hub.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local testing)

Supabase's built-in email sender is limited to a few emails per hour, which is fine for testing. Before you launch publicly, set up your own SMTP provider (Authentication → Emails → SMTP settings), for example Resend or Brevo.

## 5. Make yourself admin

1. Sign up on your live site.
2. In Supabase → SQL Editor, run (with your username):
   ```sql
   update public.profiles set role = 'admin' where username = 'YOUR_USERNAME';
   ```
3. Refresh the site. **Dashboard** now appears in your account menu. From **Users & roles** you can promote devs and ban accounts.

---

## Roles

| | Visitor | User | Dev | Admin |
|---|:-:|:-:|:-:|:-:|
| Browse everything | ✓ | ✓ | ✓ | ✓ |
| Post loadouts, clips, clans, LFG; vote; join tournaments; submit codes | | ✓ | ✓ | ✓ |
| Dashboard: approve codes, delete any post, tournaments, polls, tier list, weapons | | | ✓ | ✓ |
| Manage users, roles, bans and site settings | | | | ✓ |

Banned users can still browse but can't post, vote or upload.

## How the loadout generator works

**Build generator (default tab).** Picks a weapon and up to 5 attachments and writes a CODM code like `KRM-262-1C2C5E6A9A` (slot number + attachment letter per pair). To keep codes importable it prefers, in order: pairs seen in staff-approved in-game codes, staff Gunsmith data, then a cautious guess (letters A–C only). "Proven attachments only" (on by default) skips guesses entirely. The import-confidence bar shows how much of a build is backed by real data. Players can reroll or lock slots, copy the code or link, or save a build card image for TikTok and Instagram. Logic: `src/lib/builds.ts`.

**In-game codes tab.** CODM generates share codes inside the game (Gunsmith → Share), and there's no public way to create valid codes outside it. So the generator never invents codes. Members submit codes copied from their own Gunsmith, staff test each one with **Gunsmith → Import** and approve it, and **Roll** picks a random approved code. Players can report codes that stop working (for example after a balance patch). A code with 3 reports goes back to the review queue automatically.

## Community posts

`/posts` is a text board: Discussion, Question, Guide, News and Off-topic posts, with upvotes and replies. Authors and staff can delete posts and replies; staff also see them under Dashboard → Community posts → Posts.

## Players directory

Hidden by default. Turn it on in Dashboard → Site settings → "Show the Players directory". Staff can always open `/players`.

## DMZ (parked)

The DMZ page is switched off. Its code is in `src/app/_dmz/` (folders starting with `_` aren't routes). To bring it back, rename the folder to `src/app/dmz` and add `{ href: "/dmz", label: "DMZ" }` to the menu in `src/components/Navbar.tsx`.

## Updating after a new CODM season

Re-run `supabase/schema.sql`: it adds any weapons missing from the list (current through Season 9, 2026) and never deletes yours. Add new guns any time in Dashboard → Weapons.

## Speed

`npm run dev` compiles each page the first time you open it, so it feels slow. The real site (`npm run build && npm start`, or Vercel) is much faster. Run `npm run build && npm start` locally to see real speed.

## Team page & TikTok tournaments

- `/team` lists every admin and dev. In Dashboard → Users & roles, give each one a title (e.g. "CEO & Founder") and an order number; order 0 gets the big featured card.
- Everyone can add TikTok, YouTube, Instagram, Twitch, X and Discord handles on their profile. Only handles are stored, and the site builds the links itself.
- When creating a tournament, pick a **Host** (any admin or dev) and tick **Streamed live on TikTok**. The tournament card then shows "Hosted live on TikTok by …" and a **Watch live** button that opens `tiktok.com/@host/live`. It turns red while the event is running.

## Uploads & storage (free plan)

- **Screenshots** are resized to at most 1920px and re-saved as WebP on the player's device, usually 150–600 KB. This also strips hidden metadata like GPS location. Storage limit: 5 MB per file.
- **Clips** are TikTok links, so they use no storage. Full links (`tiktok.com/@user/video/…`) play right on the site with TikTok's embed player; short `vm.tiktok.com` links open TikTok. Clips are hidden after 7 days and deleted by the daily `/api/keepalive` job.
- **Quota:** 60 screenshots per person (staff exempt). Deleting a post frees its slot.
- Files are served with a one-year cache header to save bandwidth.

## Security

- **Row Level Security** is on for every table. The rules live in the database, so nobody can bypass them by calling the API directly.
- Users can only edit or delete their own posts. Counters, owners, timestamps and file paths are set or checked by the database, not the browser. A post can only reference a file in its author's own upload folder.
- One vote per person per loadout, clip, post and poll, enforced by primary keys.
- Only admins can change roles, bans, team titles and site settings, enforced by a database trigger. Banned users can't post, vote, upload or edit their profile.
- **Rate limits** (database triggers): for example 5 posts per 10 minutes, 15 replies per 5 minutes, 6 clips per hour, 3 clans per day. Staff are exempt.
- Uploads only accept real images and videos within the size limits. Screenshots are re-encoded, so a disguised file can't get through.
- Links: clip links must be `https://`; social links are built from validated handles; every external link opens with `noopener noreferrer`.
- Headers (`next.config.mjs`): Content-Security-Policy, HSTS, X-Frame-Options, nosniff, Referrer-Policy and Permissions-Policy. The Next.js image optimizer is disabled.
- Dependencies: Next.js 15.5.28 and React 19, with `npm audit` reporting 0 vulnerabilities. Run `npm audit` every month or so and update when it reports anything.

### Supabase dashboard settings to turn on (one time)

1. **Authentication → Providers → Email:** turn on *Confirm email* and *Secure email change*. Set the minimum password length to 8 or more.
2. **Authentication → Attack Protection:** turn on **CAPTCHA** (Cloudflare Turnstile is free) to stop bot sign-ups. Leaked-password protection is a Pro-plan feature.
3. **Authentication → Rate Limits:** keep the defaults or lower them.
4. **Project Settings → API:** never share the `service_role` key, and never put it in this project or in Vercel.
5. Turn on **two-factor authentication** for your own Supabase, Vercel and GitHub accounts. Those are the real keys to the site.

## Project layout

```
supabase/schema.sql        database, security rules, storage, starter weapons
src/app/                   pages (one folder per route)
src/app/admin/             dashboard (guarded server-side; devs + admins only)
src/components/            UI, cards, navbar, motion helpers
src/lib/                   Supabase clients, types, constants, helpers
src/middleware.ts          keeps the login session fresh, protects /admin and /profile
```

## Keeping Supabase awake

Supabase pauses free projects after 7 days with no activity. Two automatic keep-alives are included; set up at least one:

1. **Vercel Cron** (if the site is on Vercel): `vercel.json` calls `/api/keepalive` every day, and that route runs one database query. In Vercel → Settings → Environment Variables, add `CRON_SECRET` (any long random text) so only Vercel can call it. Check it under Vercel → Settings → Cron Jobs.
2. **GitHub Actions**: `.github/workflows/keepalive.yml` queries Supabase every 2 days. In GitHub → your repo → Settings → Secrets and variables → Actions, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (same values as `.env.local`). Test it from the Actions tab with **Run workflow**.

If it pauses anyway, open the Supabase dashboard, select the project and click **Restore project**. Your data is kept.

## Editing the site without code (Dashboard)

- **Site content** (admins): page titles and intros, home page text and cards, the creator box on the Team page, dropdown lists (ranks, regions, LFG modes, clan focus), Gunsmith slot names and the footer. Changes go live right after saving.
- **Gunsmith data** (staff): pick a gun and, with +/− buttons, set how many options each slot 1–9 has (6 means letters A–F; 0 means the gun doesn't have that slot). The generator then only writes slot/letter pairs that exist. Naming the attachments is optional. "Copy from another gun" speeds up similar guns. Approved in-game codes also teach the generator.
- **Site settings**: name, tagline, Discord link, announcement banner, Players directory.
- Also: tournaments, polls, tier list, weapons, users and roles, and moderation.

## Free plan limits to know

Supabase's free plan includes 500 MB of database storage, 1 GB of file storage and 5 GB of bandwidth per month, and pauses projects after a week of no activity. Video clips use storage fastest, so keep an eye on usage in the Supabase dashboard. Vercel's Hobby plan is for non-commercial projects.

---

Fan-made community site. Not affiliated with or endorsed by Activision or TiMi Studio Group.
