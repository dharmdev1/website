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

## Admin panel setup (once per browser)

1. On GitHub: **Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token**.
   - Repository access: **Only select repositories**, choose this repository.
   - Permissions: **Contents: Read and write** (Metadata read is added automatically).
2. Open `https://your-site/admin/`, enter owner, repository, branch and the token, and choose a passphrase (12+ characters).
3. Edit anything. The preview on the right shows unpublished changes (Desktop, Tablet and Phone widths).
4. Press **Publish**. All changed files go into **one commit**, and Cloudflare redeploys in about a minute.

What you can edit: every text field, list item (add, delete, duplicate, reorder), section order and visibility,
role colors, default light or dark mode, the 3D background and its colors, speed, density and brightness,
and image uploads.

## Security model

- The token is **encrypted in the browser** with AES-256-GCM. The key comes from your passphrase via PBKDF2-SHA256 (310,000 rounds).
  The passphrase is never stored. The token is only decrypted in memory while unlocked, and the session locks after 15 minutes idle.
- The token is never written to the repository.
- The public site renders content with `textContent` only (no `innerHTML`), and links are checked against `javascript:` and `data:` URLs.
- `_headers` sets a strict Content-Security-Policy (scripts only from this origin; network only to this origin and `api.github.com`).
- **Important:** a static site cannot truly hide `/admin`. What protects publishing is that a valid GitHub token is required to write.
  For an extra layer, add **Cloudflare Access** (Zero Trust) in front of `/admin/*`. It is free for small teams.
- Use a token limited to this one repository, and rotate it if a device is lost.
  If a branch protection rule requires pull requests, publishing from the admin will be refused; allow it for your account or publish to a separate branch.

## Extending

- **New 3D background**: add `src/background/scenes/<name>.js` exporting `default function create({ THREE, scene, camera, p })`
  that returns `{ update(t, dt, mouse), dispose() }`. Register it in `LOADERS` in `src/background/manager.js`
  and add it to the options in `src/admin/schema.js`.
- **New section**: add `src/sections/<name>.js`, register it in `src/sections/index.js`, add a data file name to
  `DATA_FILES` in `src/core/store.js` if it needs its own JSON, and list it in `schema.js`.
- **Fonts and neutral colors**: edit the tokens at the top of `assets/css/base.css`.

## Your photo

In the admin panel open "Site and hero", then "Hero", then "Your photo", and press "Upload image". The photo shows in the live preview straight away and goes live when you publish. Size and shape (circle or rounded square) can be changed there too.

## Editing visually

Open `/admin/`. The right side is your live site. Click any text or image in it and the editor jumps to that field. Change it, check the preview, then press **Save** (or Ctrl+S). Saving makes one commit, and Cloudflare redeploys the site.

The **Appearance** tab has the Wallpaper studio: pick a wallpaper, a color palette, speed, amount and brightness, and watch the preview change.

## Contact form (sends email to you)

The form posts to `functions/api/contact.js`, a Cloudflare Pages Function. It sends the email through Resend, so no password or key is stored in the repo.

1. Make a free account at https://resend.com and create an API key.
2. In Cloudflare: Pages project, **Settings**, **Environment variables** (Production), add:
   - `RESEND_API_KEY` (set as a secret): your Resend key
   - `CONTACT_TO`: the email address that should receive messages
   - `CONTACT_FROM` (optional): for example `Portfolio <hello@yourdomain.com>` once you verify your domain in Resend
3. Redeploy. Until you verify a domain, Resend only lets the default sender (`onboarding@resend.dev`) deliver to the email you registered with, so use that address for `CONTACT_TO`.

The form has a hidden spam trap, length limits, and only accepts posts from your own site. For heavier spam, add a Cloudflare rate limiting rule for `/api/contact`. You can turn the form off or rename its labels in the Contact tab.
