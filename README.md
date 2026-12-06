# Date planner

A small phone-first invitation: she types her name, says yes (the No button
won't let her say no), picks a day, a time and the food, and gets a postcard to
keep. Her answers are emailed to you through Gmail.

- `src/App.tsx` — the five screens, the No button and the heart transitions
- `src/postcard.ts` — the drawn postcard (1080×1920 PNG)
- `api/send.ts` — Vercel function that emails you her answers via Gmail SMTP
- `public/roses/` — the rose photos for the No-button burst

## Run it locally

```bash
npm install
npm run dev          # the app, without email
npx vercel dev       # the app + /api/send (needs the env vars below in .env)
```

## Set up email (Gmail)

1. Turn on **2-Step Verification** for your Google account.
2. Create an **app password** at <https://myaccount.google.com/apppasswords>
   (name it "Date planner"). Google shows 16 letters once — copy them.
   This is not your normal Gmail password and can be revoked any time.
3. In Vercel → your project → **Settings → Environment Variables**, add:

   | Name                 | Value                                     |
   | -------------------- | ----------------------------------------- |
   | `GMAIL_USER`         | your Gmail address                        |
   | `GMAIL_APP_PASSWORD` | the 16-letter app password (no spaces)    |
   | `MAIL_TO`            | where to send her answers (optional)      |
   | `VITE_HER_NAME`      | the name she must type (default `you`) |
   | `VITE_YOUR_NAME`     | your name on the postcard (default `me`)  |

4. Redeploy so the variables take effect.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On <https://vercel.com/new>, import the repository. Vercel detects Vite;
   keep the defaults (build `npm run build`, output `dist`).
3. Add the environment variables above, then deploy.
4. Open the link on your phone and try the whole flow once — you should get
   the email within a few seconds.

## Rose photo credits

From Wikimedia Commons (backgrounds removed for the burst):

- "- Flower 02 -" — Nino Barbieri, CC BY-SA 2.5
- "Rosa Roja Spain Camuñas" — Pavlemadrid, CC BY-SA 3.0
- "Extracted pink rose" — Kurt Stüber, CC BY-SA 3.0
- "YosriDec04MawarKampung1 Extracted" — Yosri (ms.wikipedia), CC BY-SA 3.0
- "Rose20090913 36" — Bff, CC BY-SA 3.0
