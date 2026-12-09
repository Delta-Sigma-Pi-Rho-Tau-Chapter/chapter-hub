# Rho Tau Chapter Hub: setup guide

Phase 1 of the chapter website: shared chapter password, calendar, attendance with QR check-in,
dues ledger, roster, and an E-board section behind a second password.

You'll do this once. Plan on about 30 minutes.

---

> **If PowerShell says "running scripts is disabled on this system"** when you type an `npm`
> command, type `npm.cmd` instead of `npm` (for example `npm.cmd run dev`). For the password tool you
> can also run `node scripts/hash-password.mjs` directly.

## 1. Install the project

Open a terminal in this `chapter-hub` folder and run:

```powershell
npm install
```

> **OneDrive tip:** this folder lives in OneDrive, which tries to sync the thousands of files in
> `node_modules`. If OneDrive gets slow or `npm` shows "EPERM" errors, move the `chapter-hub` folder
> somewhere outside OneDrive (for example `C:\Projects\chapter-hub`). The code will live on GitHub
> anyway, so it's still backed up.

## 2. Create the database (Supabase)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New project**.
   - Name: `rho-tau-hub`. Region: **East US**. Save the database password somewhere safe.
2. When the project is ready, open **SQL Editor → New query**.
3. Open `supabase/schema.sql` from this folder, copy all of it into the editor, and click **Run**.
4. Optional: open `supabase/seed.sql`, **replace the sample names with real brothers**, then run it
   the same way. (You can also add everyone later from the site's **E-board → Roster** page, but you
   need at least yourself on the roster to sign in. Make sure one row has `true` for E-board.)

## 3. Connect the site to the database

1. In this folder, copy `.env.example` and rename the copy to `.env.local`.
2. In Supabase, open **Project Settings**:
   - **Data API** → copy the **Project URL** into `SUPABASE_URL=`
   - **API Keys** → copy the **secret** key (starts with `sb_secret_`; older projects call it
     `service_role`) into `SUPABASE_SECRET_KEY=`

   The secret key can read and change everything. Never post it in a group chat or put it in the code.

## 4. Create the passwords

If `SESSION_SECRET=` is empty in `.env.local`, run this and paste the line it prints there:

```powershell
npm run make-secret
```

Then set the two passwords. This saves them into `.env.local` for you:

```powershell
npm run hash-password
```

Run it **twice**: type `chapter` the first time (the password every brother uses) and `eboard` the
second time (officers only). Your typing is hidden. The site stores only a scrambled version of each
password, so even someone who sees `.env.local` can't read them.

## 5. Try it on your computer

```powershell
npm run dev
```

Open http://localhost:3000, enter the chapter password, and pick your name. Then click **E-board**,
enter the E-board password, and add a few brothers on the **Roster** page.

## 6. Put it online (GitHub + Vercel)

1. Install Git from [git-scm.com](https://git-scm.com/download/win) if you don't have it.
2. Create a **GitHub organization** for the chapter (for example `dsp-rhotau`) and a private
   repository in it named `chapter-hub`. Then, in this folder:

   ```powershell
   git init
   git add .
   git commit -m "Phase 1 chapter hub"
   git branch -M main
   git remote add origin https://github.com/YOUR-ORG/chapter-hub.git
   git push -u origin main
   ```

   `.env.local` is never uploaded (it's listed in `.gitignore`).
3. On [vercel.com](https://vercel.com), click **Add New → Project** and import the repository.
4. Before clicking Deploy, open **Environment Variables** and add the same five values from
   `.env.local`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET`, `CHAPTER_PASSWORD_HASH`,
   `EBOARD_PASSWORD_HASH`.
5. Click **Deploy**. You'll get a link like `chapter-hub.vercel.app` to share with the chapter.

---

## 7. Turn on email (optional)

The hub can email brothers: reminders (dues due in 3 days, required events and action items the day before), decisions on their excuses, hours and reimbursements, a Monday summary, and announcements when the poster ticks "Also email it". Emails only go to the address on each brother's profile, and every email has a link to turn any kind off.

1. Sign in to the chapter Gmail. Google Account → Security → turn on **2-Step Verification**.
2. Google Account → Security → **App passwords**. Make one called "Chapter Hub" and copy the 16 letters. (This is not the Gmail password, and it only works for sending mail. To cut it off, delete it there.)
3. Run `npm run make-secret` and copy the result.
4. Vercel → the project → Settings → Environment Variables, add:
   - `GMAIL_USER`: the chapter Gmail address
   - `GMAIL_APP_PASSWORD`: the 16 letters (spaces don't matter)
   - `CRON_SECRET`: the text from step 3
5. Deployments → the latest one → ⋯ → Redeploy.
6. In the hub: E-board → Chapter settings → **Send me a test email**.

Vercel runs the reminders every day at 8 or 9 AM New Jersey time (`vercel.json`). Gmail lets one account send about 500 emails a day, plenty for the chapter. When a new person takes over the chapter Gmail, make a new app password and replace `GMAIL_APP_PASSWORD` in Vercel.

## Everyday tasks

**Change a password (every semester, and when officers turn over)**
Run `npm run hash-password`, then in Vercel go to **Settings → Environment Variables**, replace
`CHAPTER_PASSWORD_HASH` (or `EBOARD_PASSWORD_HASH`), and redeploy (**Deployments → ⋯ → Redeploy**).
Everyone using the old password is signed out automatically.

**Add photos to the slideshow**
Put the image in `public/gallery/` and add a line for it in `src/config/gallery.ts`. Only use photos
the brothers in them are happy to have on the site.

**Someone graduates or leaves**
E-board → Roster → **Deactivate**. Their name disappears from the sign-in list. Their history stays.

**Take attendance**
Attendance → **Take attendance** on the event → put the QR code on a screen. Brothers scan it with
their phone camera and tap **Check me in**. The code changes every 30 seconds. Use the roster on the
same page to mark excused absences. Only events marked "attendance required" count toward the rate.

**Charge dues**
E-board → Dues ledger → **New charge**. It goes to every active brother unless you pick specific
people. Click a cell to mark it paid.

---

## How it's built (for whoever maintains it next)

- **Next.js 16** (App Router, Cache Components) in `src/app`. Pages that need a signed-in brother are
  in `src/app/(hub)`. Read `AGENTS.md` before changing Next.js code: this version differs from
  older tutorials.
- **Supabase** (Postgres) holds the data. Only the website's server talks to it, using the secret
  key. Row Level Security is on with no policies, so the public key can't read anything.
- **Sign-in** (`src/lib/session.ts`): a signed cookie holds who you picked and whether the E-board
  section is unlocked. Every page and every form action checks it on the server.
- **Shared-password limits:** anyone with the chapter password can pick any name, so the site works
  on trust between brothers. If that becomes a problem, switch to individual logins (Supabase Auth
  with Google) without changing the database.
