# Medha Program Management

Program portal for **Online Tech Academy** — Bangladesh.
A static website that reads and writes the program's Google Sheets.

- **Live site:** `https://medha-program-management.pages.dev`
- **In-site guide:** open the site → sidebar `…` → **Publish & setup**
- **No build step.** Plain HTML, CSS and JavaScript — upload the folder as it is.

## What is in here

| Path | What it is |
|---|---|
| `index.html` | The portal shell (all 15 pages) |
| `guide.html` | The step-by-step guide (hosting + backend) |
| `assets/` | Scripts, styles and images |
| `assets/vendor/docx.min.js` | Used to build the Word result cards |
| `assets/appreciation.js` | The **Appreciation** page — certificate templates, preview, Word export |
| `assets/appreciation-img.js` | The three certificate marks (OTA emblem, Medha logo, signature) as data images |
| `assets/appreciation-bg.js` | The two certificate backgrounds (brand + regular) as data images — the artwork without any writing, so every line of the certificate can be edited live |
| `assets/img/ota-emblem.png`, `assets/img/medha-logo-square.jpg`, `assets/img/signature.png` | The same artwork as plain files (fallback) |
| `sw.js` | Service worker — keeps the portal fast and offline-friendly |
| `backend/Code.gs` | The Google Apps Script backend (paste into script.google.com) |
| `docs/HOSTING.md` | How to publish (Cloudflare Pages, Netlify, Firebase, GitHub Pages) |
| `docs/SETUP.md` | How to connect the backend and the three spreadsheets |
| `_headers` | Security headers — Cloudflare Pages and Netlify read this automatically |
| `_redirects` | Sends every address to the portal |

## Speed (why the portal opens at once)

- **The backend never blocks the screen.** The Apps Script and the sheets are
  read at the same time and the first one to answer wins, so the Overview
  paints in about a second even when the script is slow or unreachable.
- **Every backend call has a timer** (12 s for data, 7 s for the connection
  check), so a hung script can no longer freeze the portal.
- **The cached data is kept** — an incomplete cache still paints the screen and
  refreshes quietly in the background.
- **The certificate artwork loads on demand.** The two Appreciation data-image
  files (~160 KB) are fetched the first time the Appreciation page is opened,
  not on every visit.
- **The logos are WebP** (or inlined), so the first load carries about 158 KB
  instead of half a megabyte.

## The sidebar launchers

Three items in the sidebar open something outside the portal:

| Item | What it does |
|---|---|
| **Medha Ai** | Opens `http://app.medha.pro/` — the Medha Ai app |
| **OTAHelpDesk** | Opens `https://admin.otahelpdesk.com/` — the OTA help desk |
| **BDFB Support** | Opens `https://supportadmin.bdfunnelbuilder.com/` — the BDFB support desk |
| **Medha Support** | The in-portal support desk (`https://app.medha.pro/ops/support`) |

**Medha Ai**, **OTAHelpDesk** and **BDFB Support** work the same way: click the
item and a small menu opens under it with **New Tab** (a new tab in this same
browser) and **Open in this Tab** (replaces the current page). Both entries are
real links, so the browser opens them itself and no popup blocker can stop
them.

**Medha Support** keeps its own page inside the portal — the launcher, the
inline frame and the native ticket list.

## The Assessment Survey page

The **Survey** page shows what the members filled in themselves in the
Assessment Survey form. It reads three tabs of the program sheet —
**Assessment Survey**, **NCM Part-1** and **NCM Part-2** — and puts them in
one table.

- every submission: name, NCM ID, program, district, the four phase
  percentages, the overall average and how many benefits were received
- **search** by name, NCM ID, phone or district, and filter by program
  (Part 1 / Part 2) or by progress (80%+, 40–79%, below 40%, missing a
  benefit)
- click any row to open the full answer: every phase, the reason behind each
  answer, the uploaded files, the Google Drive links and the benefits
- **Export** downloads the list as a CSV file

The page is read-only — it never writes to the sheet. It needs the new
`getSurveyRows` action in the backend (`backend/Code.gs`), so redeploy the
Apps Script once (see the steps below).

## The Appreciation page

The sidebar item **Appreciation** replaces the old Feedback tab. It makes a
Certificate of Appreciation for the program members:

- pick the members (All / NCM PART-1 / NCM PART-2, search, one certificate each)
- the content is filled in from the member and can be edited
- two built-in templates — *Appreciation 1 — Brand Color* and *Appreciation 2 — Regular*
- **Download DOCX**, **Print / Save as PDF**, **Save to Google Docs**, **Email to members**, **Preview all**
- the file name is the Member ID and nothing else (`NCM-01.docx`)
- every line of the certificate is drawn live on the artwork, so an edit in the
  content editor shows up in the preview, in the print/PDF and in the Word file
- the Appreciation history keeps the members, the template, the issue date
  (`05/11/2026, 16:09:12`) and the action
- the template library keeps your own files (deleting one asks for the master code `2026`)

**Save to Google Docs** needs the backend: re-deploy `backend/Code.gs` (it now
carries the `createAppreciationDocs` action). Without it the button says so
instead of failing silently.

## The NCM feedback page (`feedback.html`)

A separate, very light page — it opens on its own, without the portal:

**https://medha-program-management.pages.dev/feedback.html**

It collects the NCM Part 01 / Part 02 phase feedback that the process
document asks for:

1. **Member information** — name, Member ID, program, phone
2. **Phase & task** — the phase (01–04), the timeline day fills itself, the
   phase tasks are pre-written and can be edited
3. **Task results** — what the work finally produced
4. **Tools used** — the AI tools and platforms (tap the chips to add them)
5. **Practical evidence** — screenshots, documents, links, videos
6. **Acknowledgement feedback** — what I learned, how much I understood (1–5),
   how much I could apply (1–5), satisfaction (1–5), challenges, improvement
   areas

On **Submit Feedback** it shows the iOS-style popup and sends the feedback
**by email** to the Operation Team — with the Medha banner and footer image —
and also files the row in the **NCM Feedback** tab of the program sheet.

- The email goes through the Apps Script (`sendMail`) — if the server cannot
  be reached the mail app opens with everything written out, so nothing is lost.
- The sheet copy needs the backend: re-deploy `backend/Code.gs` (it carries
  the new `saveFeedback` action). The email works without it.
- A half-filled form is kept on the device as a draft; **Clear** removes it.
- A member can be pre-filled with
  `feedback.html?memberId=NCM-P2-01&name=Sohel+Razzak&program=NCM+Part+02`.

## The mail banner

Every email the portal sends carries the same branded banner:
`assets/img/mail-footer.png` (2172 x 724). One file, used in six places:

- the auto-mail banner at the top (`backend/Code.gs` → `DEFAULT_BANNER`)
- the Mail portal composer and its preview (`assets/app.js`)
- the footer image at the bottom of every program mail and of the
  **Scores & results** mail
- the feedback page mail (`feedback.html`)

To change the banner: replace that one PNG (same name, 2172 x 724) and push
it. Nothing else has to be touched.

## The three spreadsheets

| Spreadsheet | ID |
|---|---|
| Medha Program | `1f1lPFlXA8tRXtg5GfyetufaUYHYnZPn9AfCHiOwZwII` |
| NCM Part 1 | `1DIcYeYPIascTRDhthEq2fG5kCAtL_-t4_kbu5n-pDmE` |
| Medha Batch-01 Master | `1PZ4Ccbec-Qm5m_s4mFya_X24Ykd9HGgw0Mcmfpf9zZw` |

## Uploading this folder to GitHub

1. Unzip `medha-program-management.zip` — you get a folder with the files inside it.
2. Open the repository on GitHub → **Add file** → **Upload files**.
3. Drag the **contents of that folder** (the files *and* the `assets`, `backend`,
   `docs` folders) into the upload box. `index.html` has to end up directly in the
   repository root, and `assets/img/` has to stay a folder inside `assets`.
4. Write a commit message such as `Update the site` → **Commit changes**.

Cloudflare Pages redeploys by itself — the address stays the same.
Nothing here needs to be changed; upload it exactly as it is.

## Publishing to Cloudflare Pages

1. Push this folder to a Git repository.
2. Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Build command: leave empty. Output directory: `/`.
4. The address becomes `https://<project>.pages.dev`.

The `_headers` file is applied automatically, so the site ships with a strict
Content-Security-Policy and the other standard security headers.

## Writing back to the sheets

The site is read-only until the Apps Script backend is connected
(site → `…` → `2026` → **Connect backend**). The backend runs as the sheet
owner, so no sheet needs to be made public.

## Updating the Apps Script backend

There are **two separate Apps Script projects**, and their code must not be
mixed. See `backend/READ-ME-FIRST.txt` for the full guide.

| File | Goes into which project |
|---|---|
| `backend/Code.gs` | the **portal** backend (the one the site calls for members, files, support) |
| `backend/Code-Assessment-with-Survey.gs` | the **Assessment form / Applications** backend (your own uploaded script + the new survey reader) |
| `backend/SURVEY-PATCH.gs` | just the survey reader — paste it into a live script without touching anything else |

Whenever the backend changes, the live script has to be told about it:

1. Open the Apps Script project.
2. Replace the whole `Code.gs` with the file from `backend/`.
3. Press **Save**, then **Deploy** → **Manage deployments** → the pencil
   icon → **Version: New version** → **Deploy**.
4. The web app URL stays the same — nothing has to be changed in the site.

A *new version* is needed; editing and pressing **Save** alone is not enough,
because the old version keeps serving the site. The new **Survey** page
needs the `getSurveyRows` action this way.
