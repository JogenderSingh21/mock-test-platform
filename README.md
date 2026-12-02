# Mock Test Practice

Static front end (`public/`) + small serverless API (`api/`) + Vercel Blob storage.

```
public/        the website (index.html, app.js, style.css, admin.html, vendor/)
api/           serverless routes: signup, login, logout, me, content, asset, state, admin/upload
api/_lib/      storage (Blob), auth (scrypt + signed cookie), helpers
seed/          the bundled papers and figures (served only through the API, to signed-in users)
scripts/seed.js  optional: copy ./seed into your Blob store
serve.js       local dev server (no Vercel needed; stores data in ./.data)
```

## Run locally
```
npm install
node serve.js        # http://localhost:3000   (data goes to ./.data, delete it any time)
```
Optional `.env.local` (see `.env.example`): `ADMIN_EMAIL`, `SESSION_SECRET`, `SIGNUP_CODE`.

## Deploy on Vercel
1. Push this folder to a GitHub repo and import it in Vercel (Framework preset **Other**, build command empty, output directory `public`).
2. Project -> **Storage** -> Create -> **Blob** -> choose **Private** -> connect it to the project. This adds `BLOB_READ_WRITE_TOKEN` automatically.
3. Project -> Settings -> **Environment Variables**:
   - `SESSION_SECRET` = a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `ADMIN_EMAIL` = the **username** of your admin account (name kept as is; that account sees the **Admin** button and can upload papers)
   - `SIGNUP_CODE` = optional; if set, signing up requires this code
4. Redeploy. Open the site, **Create an account** with the admin email.
5. Optional: `BLOB_READ_WRITE_TOKEN=... npm run seed` copies the bundled papers into Blob. The site works without it because `./seed` is bundled as a fallback; papers you upload on `/admin.html` take priority.

## Blob usage (Hobby limits: 10k simple ops, 2k advanced ops / month)
- Your progress is synced about every 3 minutes while a test is open, when you switch tabs, and instantly on submit. That is one Blob write per sync.
- Reads (papers, figures, state) are simple operations and are cached by the browser for a while.
