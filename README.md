# Dharm Dev Chaudhary: portfolio

A static, responsive portfolio with a built-in admin panel. There is no server and no database.
**GitHub is the database**: all content lives in `data/*.json`, and the admin panel edits those
files by committing to this repository. Cloudflare Pages then redeploys automatically.

```
.
├── index.html               Public site (one page, rendered from data/*.json)
├── admin/index.html         Admin panel
├── data/                    The "database" (edit via /admin, or by hand)
│   ├── site.json            Name, nav, section order, hero, role panels, footer
│   ├── projects.json        Work cards + filters
│   ├── skills.json
│   ├── experience.json
│   ├── contact.json
│   └── theme.json           Colors, default light/dark, 3D background settings
├── assets/
│   ├── css/                 base (tokens) · layout · components · admin
│   └── img/uploads/         Images uploaded from the admin panel
├── src/
│   ├── main.js              Site bootstrap and live-preview listener
│   ├── boot.js              Applies saved theme before first paint
│   ├── core/                dom (safe helpers), store (loads JSON), theme
│   ├── sections/            One module per section (nav, hero, work, skills, …)
│   ├── background/          Three.js manager + scenes (13 live wallpapers: network, particles, waves, starfield, knot, galaxy, matrix, terrain, aurora, cubes, helix, robot, space)
│   └── admin/               crypto, vault, github, editor, schema, main
├── vendor/                  three.module.min.js (pinned r160, self-hosted)
├── _headers                 Cloudflare security headers + CSP
└── robots.txt
```

## Run locally

ES modules need a web server (not `file://`):

```
npx serve .        # or: python3 -m http.server 8080
```

Open `http://localhost:8080/` and `http://localhost:8080/admin/`.

## Deploy: GitHub + Cloudflare Pages

1. Create a GitHub repository and push this folder to the `main` branch.
2. Cloudflare dashboard, **Workers & Pages**, **Create**, **Pages**, **Connect to Git**, choose the repository.
3. Build settings: **Framework preset: None**, **Build command: (empty)**, **Build output directory: `/`**.
4. Save and deploy. Every push to `main` redeploys the site.

## Admin login (username and password)

The admin at `/admin/` signs you in with a username and password. The GitHub token is kept on the server as a Cloudflare secret and the browser never sees it. Setup takes about five minutes, once.

1. **Make a GitHub token for the server.** GitHub, Settings, Developer settings, Fine-grained tokens, Generate. Resource owner: you. Repository access: Only select repositories, pick `website`. Permissions, Repository permissions, **Contents: Read and write**. Copy the token (`github_pat_...`).
2. **Make your password hash.** On your computer, in this folder, run `node tools/hash-password.mjs`. Type a password of at least 12 characters (nothing is shown). It prints two lines: `ADMIN_PASSWORD_HASH` and `SESSION_SECRET`. Your password itself is never stored anywhere.
3. **Add settings in Cloudflare.** Workers & Pages, your project, Settings, Variables and Secrets, add these for Production (use type **Secret** for the first four):

| Name | Value |
| --- | --- |
| `GITHUB_TOKEN` | the token from step 1 |
| `ADMIN_PASSWORD_HASH` | the line from step 2 |
| `SESSION_SECRET` | the line from step 2 |
| `ADMIN_USER` | the username you want, for example `dharm` |
| `GITHUB_OWNER` | `dharmdev1` (default) |
| `GITHUB_REPO` | `website` (default) |
| `GITHUB_BRANCH` | `main` (default) |

4. Redeploy (Deployments, Retry deployment). Open `/admin/` and sign in.

Notes: sessions last 8 hours; 8 wrong tries from one address pause sign-in for 15 minutes; saves are restricted to `data/*.json` and images under `assets/img/uploads/`, so the admin cannot change code. If the server settings are missing, the admin offers the older mode where a GitHub token is encrypted in your browser. For a second gate, protect `/admin/*` and `/api/admin/*` with Cloudflare Access.

## Security model

- **Server login:** the password is checked on the server against a salted PBKDF2-SHA256 hash. The GitHub token is a Cloudflare secret and never reaches the browser. The session cookie is signed (HMAC-SHA256), HttpOnly, Secure and SameSite=Strict. Every write needs a same-origin request with a custom header.
- **Limited writes:** the save endpoint only accepts `data/*.json` (valid JSON) and images under `assets/img/uploads/`. It cannot touch code or headers.
- **Fallback mode:** if the server settings are missing, the admin can keep a GitHub token encrypted in the browser (AES-256-GCM, PBKDF2 310,000 rounds, locks after 15 minutes idle).
- Nothing secret is ever written to the repository.
- The public site renders content with `textContent` only (no `innerHTML`), and links are checked against `javascript:` and `data:` URLs.
- `_headers` sets a strict Content-Security-Policy (scripts only from this origin).
- A static `/admin` page cannot be truly hidden; the login and the server-side token are what protect publishing. For an extra layer add **Cloudflare Access** in front of `/admin/*` and `/api/admin/*`.
- If a branch protection rule requires pull requests, saving from the admin is refused; allow it for the token's account or use a separate branch.

## Extending

- **New 3D background**: add `src/background/scenes/<name>.js` exporting `default function create({ THREE, scene, camera, p })`
  that returns `{ update(t, dt, mouse), dispose() }`. Register it in `LOADERS` in `src/background/manager.js`
  and add it to the options in `src/admin/schema.js`.
- **New section**: add `src/sections/<name>.js`, register it in `src/sections/index.js`, add a data file name to
  `DATA_FILES` in `src/core/store.js` if it needs its own JSON, and list it in `schema.js`.
- **Fonts and neutral colors**: edit the tokens at the top of `assets/css/base.css`.

## Your photo and the AI touches

In the admin open the **Photo** tab: upload a photo, then choose where it sits (left, right or above the headline), its shape (circle, rounded, squircle, hexagon, arch), ring, size, zoom, brightness, floating motion, black and white on hover, 3D tilt and a status badge. Drag the photo in the preview to move it and scroll over it to zoom.

When a visitor moves the pointer near the photo, an **x-ray brain** appears showing Code, Design, QA and AI (switch it off in the same tab). The headline words rotate (build, ship, prompt, automate) and the wallpaper tints toward the role you hover. The **AI tags** under the intro (AI-assisted dev, LLM apps, Automation, Prompt design) are edited in **Text and name**.

## Vondu, the chat assistant

A small chat button (bottom right) answers questions about you. It reads only the public content (intro, skills, projects, experience, contact) plus answers you add yourself. It runs entirely in the visitor's browser, with no download, no server and no API key, and it never touches anything in `admin/` or `functions/`.

In the admin open **Vondu chat** to change its name, greeting, suggested questions, what it may read, and to add **your own answers**. To fine tune: when you notice a question it answers badly, add an answer with the words people use. Custom answers win over automatic ones. The "Words that mean the same" list teaches it that, for example, "qa", "testing" and "tester" are the same thing.

The engine is in `src/chat/engine.js`. A small embedding model can be added there later for smarter matching without changing the chat window.

## Editing visually

Open `/admin/`. Your live site fills the screen and a panel floats at the bottom. Click any text or image in the preview and the matching field opens. The tabs are Wallpaper, Text and name, Photo, Links and email, Projects, Skills, Experience, Colors and mode, Media and Settings. Press **Save** (or Ctrl+S): that makes one commit and Cloudflare redeploys the site.

## Contact form (sends email to you)

The form posts to `functions/api/contact.js`, a Cloudflare Pages Function. It sends the email through Resend, so no password or key is stored in the repo.

1. Make a free account at https://resend.com and create an API key.
2. In Cloudflare: Pages project, **Settings**, **Environment variables** (Production), add:
   - `RESEND_API_KEY` (set as a secret): your Resend key
   - `CONTACT_TO`: the email address that should receive messages
   - `CONTACT_FROM` (optional): for example `Portfolio <hello@yourdomain.com>` once you verify your domain in Resend
3. Redeploy. Until you verify a domain, Resend only lets the default sender (`onboarding@resend.dev`) deliver to the email you registered with, so use that address for `CONTACT_TO`.

The form has a hidden spam trap, length limits, and only accepts posts from your own site. For heavier spam, add a Cloudflare rate limiting rule for `/api/contact`. You can turn the form off or rename its labels in the Contact tab.
