# Undergraduate Law Journal website

The site for the Undergraduate Law Journal at Indiana University ([uljiu.org](https://uljiu.org)).

- **Next.js and TypeScript** for the public site and the admin area
- **Supabase** for the database, article PDFs and Google login
- **Vercel** for hosting

Day to day, nobody needs to touch this code. Admins sign in at `/login` to publish articles and posts, edit the masthead, change recruitment dates and add or remove other admins.

## First-time setup

### 1. Vercel

1. In Vercel, choose **Add New > Project** and import this repository.
2. Add the three environment variables listed in `.env.example`.
3. The first deployment comes from `main`, which is still the old site. Push any commit to `nextjs-rebuild` so Vercel builds that branch, and wait for the build to finish.
4. Open **Settings > Environments > Production** and set the branch to `nextjs-rebuild`. Vercel refuses this until step 3 is done. Then promote the `nextjs-rebuild` deployment to production from **Deployments**.
5. Note the address Vercel gives you, such as `https://your-project.vercel.app`.

### 2. Google login

1. In [Google Cloud Console](https://console.cloud.google.com), create a project using the journal's Google account.
2. Set up the OAuth consent screen: audience **External**, then publish the app. It only asks for name and email, so Google doesn't need to review it.
3. Under **Clients**, create a **Web application** client. Add this authorized redirect URI:
   `https://wzwqdgskfwkzwnulutxn.supabase.co/auth/v1/callback`
4. In Supabase, open **Authentication > Sign In / Providers > Google**, turn it on, and paste in the client ID and secret.
5. On the same page, turn **Email** off. Only Google logins count as admins, so nothing else is needed.
6. In **Authentication > URL Configuration**, set the site URL to `https://uljiu.org` and add these redirect URLs:
   - `https://uljiu.org/auth/callback`
   - `https://your-project.vercel.app/auth/callback`

The first admin is `undergradlawjournaliu@gmail.com`. Sign in with it and add everyone else on the **Admins** page.

### 3. Domain

Do this last, once the Vercel address looks right.

1. In Vercel, open **Settings > Domains** and add `uljiu.org`. Vercel shows the DNS records to use.
2. Update those records wherever the domain was bought.
3. When uljiu.org shows the new site, turn off GitHub Pages in this repository's settings, merge this branch into `main`, and set Vercel's production branch back to `main`.

Merging before the domain moves would take the old site down.

## Handing over to the next board

- **Admins:** add the new board on the Admins page, then remove people who have left.
- **GitHub:** Settings > General > Transfer ownership.
- **Supabase:** add your account to the journal's organization, then use Project Settings > General > Transfer project. Data, address and keys stay the same.
- **Vercel:** import the repository into the journal's account with the same environment variables, then move the domain. Nothing is stored in Vercel.
- **Google login and the domain** belong to whichever accounts created them, so create them with the journal's account.

## Working on the code

```bash
npm install
cp .env.example .env.local
npm run dev
```

`.env.example` points at the live database, so anything you publish locally is real.

| Where | What |
|---|---|
| `app/(site)` | Public pages |
| `app/admin` | Admin pages, with every write in `actions.ts` |
| `app/globals.css` | Colors, type and layout |
| `supabase/migrations` | Tables and access rules, already applied |

Access is enforced by row-level security in the database, not only by the pages. Public pages are cached and refresh as soon as an admin saves, so they stay up if the database is briefly unavailable.

Supabase pauses free projects after about a week with little activity. A daily job (`vercel.json`) queries the database to help avoid that, but it isn't guaranteed. If it gets paused, resume it from the Supabase dashboard, or use the paid plan, which never pauses.
