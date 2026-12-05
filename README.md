# Figures

The blog of Abhinay Reddy Padidam, live at https://figures.iamabhinay.com.
One real problem per figure: the system built to solve it, and what was measured.

- Write a post: add `posts/<slug>.md` with front matter `title`, `date` (YYYY-MM-DD), `summary`, `tags`, `fig` (its number) and `draft` (`true` keeps it off the site).
- Build: `npm run build` writes `dist/` (pages, `feed.xml`, `sitemap.xml`, `robots.txt`, `llms.txt`). `npm run dev` builds and serves it on port 4321.
- Deploy: `node build.mjs && cf deploy ./dist` (assets-only Cloudflare Worker `figures`, custom domain figures.iamabhinay.com; config in cloudflare.config.ts).

The drawing was generated with Magnific. Fonts: Big Shoulders and Martian Mono (SIL Open Font License).
