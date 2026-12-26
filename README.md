# Undergraduate Law Journal website

The site for the Undergraduate Law Journal at Indiana University ([uljiu.org](https://uljiu.org)).

- **Next.js and TypeScript** for the public site and the admin area
- **Supabase** for the database, article PDFs and admin accounts
- **Vercel** for hosting

Day to day, nobody needs to touch this code. Admins sign in at `/login` to publish articles and posts, edit the masthead, run applications, post announcements, track dues and spending, and add or remove other admins.

## First-time setup

### 1. Vercel

1. In Vercel, choose **Add New > Project** and import this repository.
2. Leave the environment variables empty. The live values are in `.env.production`.
3. The first deployment comes from `main`, which is still the old site. Push any commit to `nextjs-rebuild` so Vercel builds that branch, and wait for the build to finish.
4. Open **Settings > Environments > Production** and set the branch to `nextjs-rebuild`. Vercel refuses this until step 3 is done. Then promote the `nextjs-rebuild` deployment to production from **Deployments**.
5. Note the address Vercel gives you, such as `https://your-project.vercel.app`.

### 2. First admin

Do this once. After that, admins create accounts for each other on the site.

1. In Supabase, open **Authentication > Sign In / Providers** and turn off **Allow new users to sign up**. Leave **Email** on.
2. Open **Authentication > Users > Add user > Create new user**. Enter an email and password, and keep **Auto Confirm User** ticked.
3. In the **SQL Editor**, run this with the same email:

   ```sql
   insert into public.admins (user_id, email, name, must_change_password)
   select id, email, 'Your name', false from auth.users where email = 'you@example.com';
   ```

4. Sign in at `/login`, open **Admins**, and create an account for each board member. The site shows a temporary password once. Send it to them, and they choose their own the first time they sign in.

If the only admin forgets their password, reset it in Supabase under **Authentication > Users**.

### 3. Domain

Do this last, once the Vercel address looks right.

1. In Vercel, open **Settings > Domains** and add `uljiu.org`. Vercel shows the DNS records to use.
2. Update those records wherever the domain was bought.
3. When uljiu.org shows the new site, turn off GitHub Pages in this repository's settings, merge this branch into `main`, and set Vercel's production branch back to `main`.

Merging before the domain moves would take the old site down.

## Applications

Admins run these under **Applications**. Each cycle has its own questions, rubric and dates.

- The form opens and closes by itself. Questions lock at the first application, and the rubric at the first review.
- Everyone who is an admin when applications close is a reviewer. Scores stay hidden until applications have closed and every review is in. The database enforces this, but whoever owns the Supabase account can still read the tables directly.
- After the review deadline, an admin can drop a reviewer who hasn't finished. This is recorded and can't be undone.

### What gets deleted, and when

90 days after a cycle's review deadline, a daily job deletes its PDFs, answers, email addresses, scores and comments. Applicant names and decisions stay. The date is shown on the cycle, on every application and on the form, and admins see a notice for the last 14 days. Moving the review deadline later moves the date too.

The job runs from `vercel.json` on the production site only. Files that someone downloaded are not affected.

## Finances

Only admins can see dues and spending. Amounts are stored in cents. Ledger entries are crossed out rather than deleted, and every change records who made it. Don't store card or bank details here.

## Handing over to the next board

- **Admins:** add the new board on the Admins page, then remove people who have left.
- **GitHub:** Settings > General > Transfer ownership.
- **Supabase:** add your account to the journal's organization, then use Project Settings > General > Transfer project. Data, address and keys stay the same.
- **Vercel:** import the repository into the journal's account, then move the domain. Nothing is stored in Vercel.
- **The domain** belongs to whoever bought it, so pass on that login too.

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
| `supabase/functions/admins` | Creates, resets and removes admin accounts, already deployed |
| `supabase/functions/applications` | Receives applications and deletes old ones, already deployed |

Access is enforced by row-level security in the database, not only by the pages. Public pages are cached and refresh as soon as an admin saves, so they stay up if the database is briefly unavailable.

Supabase pauses free projects after about a week with little activity. A daily job (`vercel.json`) queries the database to help avoid that, but it isn't guaranteed. If it gets paused, resume it from the Supabase dashboard, or use the paid plan, which never pauses.
