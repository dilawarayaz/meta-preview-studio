# MetaPreview Studio — SEO & Social Card Preview Tool

See exactly how your page will look on **Google, X (Twitter), Facebook and LinkedIn** — before you publish.

Type your page title, meta description and URL, and MetaPreview Studio shows you live, pixel-accurate previews of your Google search result (desktop + mobile), your X large-image card, your Facebook link preview and your LinkedIn card — plus a live SEO score with plain-English fixes and copy-ready meta tags.

## Live demo

👉 **https://meta-preview-studio-dilawars-projects-825d5766.vercel.app/**

## What it does

- **Google SERP preview** — desktop and mobile views, with real ~600px title truncation (Google cuts titles by pixels, not characters)
- **X / Facebook / LinkedIn card previews** — see your link exactly as each platform renders it, with or without a share image
- **Live SEO score (0–100)** — 8 checks with plain-English verdicts:
  - Page title: present, 50–60 characters, fits in ~600px
  - Meta description: present, 150–160 characters
  - URL / slug: valid, readable, hyphenated, lowercase
  - Open Graph title & description
  - Social share image (og:image) — present, HTTPS, 1200×630
  - X (Twitter) card type
  - Title ↔ description topic match
- **Copy-ready meta tags** — generates the full `<head>` block (title, description, canonical, Open Graph, Twitter card) with Copy and Download buttons
- **Share image** — paste an image URL or upload one from your device (upload is preview-only, never leaves the browser)
- **3 one-click presets** — Blog post, Product page, Portfolio
- **Recent checks history** — last 8 checks saved in your browser

## Tech stack

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **Tailwind CSS**
- Fully client-side — no API keys, no backend, nothing uploaded

## Run it locally

```bash
npm install
npm run build
npm start
```

Then open http://localhost:3000

## How the score works

Google truncates titles at about 600 pixels on desktop, so the tool estimates pixel width per character (wide letters like `W` cost more than narrow ones like `i`) and warns when your title will be cut off. Descriptions are checked against the 150–160 character range Google actually shows, and the URL slug is checked for readability (hyphens, lowercase, not too long).

## License

MIT — free to use, fork and improve.
