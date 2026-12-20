# 🎉 Scan Party — guest check-in

Mobile-first party check-in for ~30–50 guests. Next.js (App Router) + Supabase + Vercel.

| Page | Who | URL |
|---|---|---|
| **Admin** | You (admin password) | `/admin` |
| **Scanner + Door list** | You + helpers (scanner code or secret link) | `/scan` |
| **Guest page** | Each guest (personal link, no login) | `/g/<token>` |

## How it works / why it's secure

- Every guest has a random **24-character token** (144 bits). It's in their link and their QR code. Names and IDs are never used.
- **The browser can't touch the database.** Every table has Row Level Security turned on with *no* policies, and all privileges are revoked from the public key. The public key is only used to *listen* for realtime "something changed" pings.
- **Every read and write goes through the Next.js server** (API routes on Vercel). The server checks your admin password or the scanner code before doing anything, and it holds the secret Supabase key, which never reaches a phone.
- **Atomic check-in:** `UPDATE guests ... WHERE checked_in_at IS NULL`. If two phones scan the same guest at the same moment, exactly one wins. The other gets "already checked in".
- **Live sync:** database triggers send a tiny "changed" ping (no guest data) to secret channel names. Each phone then refetches through the server. Phones also refetch when they reconnect, come back online, or reopen the tab, and every 20 seconds as a safety net.
- Helpers see names, notes and statuses only. They can add guests (for walk-ins, via **Door list → + Add a guest**) but can't remove them, and they never see guest links.
- **Resetting the scanner code** logs out every helper phone instantly.
- **English and French.** Each phone uses its browser's language until someone taps **EN / FR** (top of every page); the choice is remembered on that phone. All text lives in `lib/i18n.ts`.

## 💸 Cost: $0

Everything runs on free plans, and neither plan bills for overages. If you go over a limit, the service stops instead of charging you.

| Service | Free plan | What a 50-guest party uses |
|---|---|---|
| Vercel Hobby | ~1M function calls/month, no overage billing | a few thousand calls |
| Supabase Free | 500 MB DB, 200 realtime connections, 5 GB egress | < 1 MB, ~60 connections |

How the app keeps usage low:
- Phones get pushed a tiny "changed" ping instead of polling constantly. The backup poll runs every 60 s while live, every 20 s while reconnecting, and **not at all while the tab is hidden**.
- QR codes are rendered on the server as SVG, with no image service or storage.

**Rules to stay at $0:**
- Never add a credit card or upgrade either project. Supabase Free and Vercel Hobby can't charge you.
- Supabase **pauses free projects after ~7 days of inactivity**. The daily keep-alive job in `vercel.json` prevents this if you set `CRON_SECRET` (step 4). Either way, open `/admin` the day before the party to confirm it loads.
- Supabase Free allows 2 active projects. If you already have 2, pause one you don't need.
- Vercel Hobby is for personal, non-commercial use, which a party with friends is.
- After the party, you can delete both projects.

---

## Setup (about 15 minutes)

You'll need free accounts on **GitHub**, **Supabase** and **Vercel**. Sign up for Vercel with your GitHub account.

### 1. Create the Supabase project

1. Go to <https://supabase.com/dashboard> and click **New project**.
2. Pick any name (e.g. `scan-party`), set a **database password** (save it somewhere; the app doesn't need it), and choose the region closest to you. Click **Create new project**, then wait about 2 minutes.
3. In the left sidebar, click **SQL Editor**, then **+ New query**.
4. Open `supabase/migrations/20261128000000_init.sql` from this project, copy **all** of it, paste it into the editor, and click **Run**. You should see "Success. No rows returned".
5. Click **+ New query** again, paste all of `supabase/seed.sql`, and click **Run**. This creates 3 test guests (Alex Test, Béatrice Côté, Sam Sample). You can remove them later from the admin page.
6. **Check realtime:** click **Project Settings** (gear icon), then **Realtime**. Make sure **"Allow public access"** is **enabled** (that is, "private channels only" is OFF). The app uses unguessable channel names instead of private channels.
7. **Copy your keys:** go to **Project Settings → API Keys**. (On older dashboards it's **Project Settings → API**.) You need three values:
   - **Project URL**, like `https://abcdxyz.supabase.co`. It's shown under **Project Settings → Data API**, or in the **Connect** dialog.
   - **Publishable key** (`sb_publishable_…`) *or* the legacy **anon public** key (`eyJ…`). This one is safe in the browser.
   - **Secret key** (`sb_secret_…`) *or* the legacy **service_role** key. ⚠️ This one is a real secret: never share it or put it in code.

### 2. Run it locally (optional, but useful)

```bash
npm install
cp .env.example .env.local     # then fill in the values (see table below)
npm run dev                    # http://localhost:3000
```

To generate `SESSION_SECRET`, run `openssl rand -base64 32` in Terminal.

**Testing the camera on a phone locally:** phone cameras only work over HTTPS. Run `npm run dev:https`. Then, on a phone on the same wifi, open `https://<your-computer's-IP>:3000` and accept the certificate warning. To find your computer's IP: **System Settings → Wi-Fi → Details**. The deployed Vercel URL is HTTPS automatically, so that's the easiest place to test.

### 3. Put the code on GitHub

1. Go to <https://github.com/new>, name the repo `scan-party`, choose **Private**, and click **Create repository**.
2. In Terminal, in this folder:
   ```bash
   git add -A
   git commit -m "Scan Party"
   git branch -M main
   git remote add origin https://github.com/<your-username>/scan-party.git
   git push -u origin main
   ```
   `.env.local` is git-ignored, so your secrets won't be uploaded.

### 4. Deploy on Vercel

1. Go to <https://vercel.com/new>, find your `scan-party` repo, and click **Import**.
2. The framework should auto-detect as **Next.js**. Leave the build settings as they are.
3. Open **Environment Variables** and add these 6 (name on the left, value on the right):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable / anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | secret / service_role key ⚠️ |
   | `ADMIN_PASSWORD` | a long password you choose (12+ characters) |
   | `SESSION_SECRET` | output of `openssl rand -base64 32` |
   | `CRON_SECRET` | another `openssl rand -base64 32` (keeps Supabase from pausing) |

4. Click **Deploy**. After about a minute you get a URL like `https://scan-party-xyz.vercel.app`.
5. If you change an env var later, go to **Deployments → ⋯ → Redeploy** so it takes effect.

### 5. First login

1. Open `https://<your-app>.vercel.app/admin` and enter your `ADMIN_PASSWORD`.
2. Tap the party name at the top to rename it (it becomes the title of every page and invitation). In the **Event** tab, set the date and message. Turn on **Track payments** only if guests pay by Interac e-Transfer.
3. In the **Access** tab, you'll see the scanner code. Use **Copy scanner link** to send it to your helpers.

---

## ✅ Test checklist (do this before the party, on the deployed URL)

Use two or three phones. Phone A is the admin; phones B and C are scanners.

- [ ] **Add a guest:** on A, in the Admin **Guests** tab, add "Test Person" with the note "+1". It appears in the list.
- [ ] **Copy the link:** tap **Copy link** on Test Person and send the link to a third phone or a laptop (the "guest").
- [ ] **Guest page:** open the link. You should see the name, a big QR code, the brightness tip, and a **Live** badge.
- [ ] **Scanner login:** on B and C, open the scanner link from **Access**. Each phone asks for a name; enter "B" and "C". Tap **Start scanning** and allow the camera.
- [ ] **Scan from two phones at once:** hold the guest's QR in front of B and C at the same time. One shows **GREEN "Welcome, Test Person!"**. The other shows **ORANGE "already checked in at … (by B)"**.
- [ ] **Live update:** within about a second, the guest page changes to "You're in. Checked in at …", and the admin count and list update on A without a refresh.
- [ ] **Scan again:** you get ORANGE "already checked in".
- [ ] **Undo:** on A, tap **Undo**, then confirm. The guest page goes back to the QR code, and **Activity** shows who undid it.
- [ ] **Door list sync:** open **Door list** on B and C. On B, search "test" (try "beatrice" too; accents don't matter), tap **Check in**, choose "QR scan", and confirm. C updates within about a second.
- [ ] **Scan vs manual race:** undo again. Then, at the same moment, B scans the QR while C taps **Confirm check-in** in the door list. Exactly one shows green; the other shows orange "Already checked in at … by …".
- [ ] **Payments** (if enabled): Test Person shows **unpaid**. Scanning their QR checks them in and marks them **paid** (a QR means they paid). Undo, mark them unpaid again, then use **Door list → Check in → Interac proof**: it asks "Has Test Person paid?" and only **Yes, paid. Check in** lets them in.
- [ ] **Offline catch-up:** turn wifi and mobile data OFF on C. It shows "No connection" in red. Check someone in on B. Turn C back on: within a few seconds it shows **Live** with the new check-in.
- [ ] **Offline scan:** with C offline, scan a code. You get a grey **"No connection — NOT checked in"** screen, never a fake green.
- [ ] **Remove:** on A, **Remove** Test Person, then confirm. The guest page immediately shows "This invitation is no longer valid." Scanning their QR now shows **RED "Not on the list"**.
- [ ] **Random QR:** scan any other QR code (a menu or a website). You get RED.
- [ ] **Export:** **Guests → Export CSV** downloads a spreadsheet.

---

## 🥳 Party night

**Before guests arrive**
- Charge the scanner phones. Remove the test guests.
- Send each guest their link (**Copy link** on each row; on phones it opens the share sheet).
- Send helpers the scanner link. On their phones, they should tap **Share → Add to Home Screen** so it opens like an app.
- Open the scanner on each phone once, enter a name, and allow the camera.

**At the door**
- **Scan:** point at the guest's QR. GREEN means let them in. ORANGE means already checked in (look at who and when). RED means not on the list.
- **Door list:** for guests without a QR (dead phone, Interac proof), search their name, tap **Check in**, pick how they proved it, and confirm.
- The **Live** badge at the top should be green. If it says **Reconnecting** or **Offline**, check wifi or data; the list catches up automatically when you're back.
- Use **Undo** for mistakes. It's recorded with your name.
- In the dark, use the **Light** button (on phones that support it) and ask guests to turn up their brightness.

**If a helper's phone is lost**, go to **Admin → Access → Reset code**. Every helper is logged out; send the new link to the ones you trust.

---

## Project layout

```
supabase/migrations/…_init.sql   tables, RLS lockdown, atomic check-in, realtime triggers
supabase/seed.sql                3 test guests
app/admin/                       admin page
app/scan/                        scanner + door list
app/g/[token]/                   guest page (QR rendered server-side as SVG)
app/api/…                        server API (all auth checks happen here)
lib/auth.ts                      signed httpOnly session cookies
lib/live.ts                      realtime + reconnect/refetch logic ("Live" badge)
components/DoorList.tsx          shared door list (search, check-in sheet, undo, paid)
```

**Stack notes:** QR scanning uses [`qr-scanner`](https://github.com/nimiq/qr-scanner). It uses the native BarcodeDetector where available and a fast WebWorker decoder elsewhere, including iPhone Safari. QR codes are generated with [`qrcode`](https://github.com/soldair/node-qrcode). Vibration works on Android only, because iOS doesn't allow it from websites; sounds work on both after the first tap.
