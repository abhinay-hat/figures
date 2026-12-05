/* Figures: a static blog. posts/<slug>.md (front matter, then Markdown) become
   dist/index.html, dist/<slug>/index.html, feed.xml, sitemap.xml, robots.txt and llms.txt.
   Front matter: title, date (YYYY-MM-DD), summary, tags, fig (its FIG. number), draft (true keeps it out). */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { marked } from 'marked'

const SITE = 'https://figures.iamabhinay.com'
const HOME = 'https://www.iamabhinay.com'
const NAME = 'Abhinay Reddy Padidam'
const EMAIL = 'abhinaypadidam97@gmail.com'
const TITLE = `Figures, by ${NAME}`
const LEDE = 'One real problem per figure: the system built to solve it, and what was measured.'
const DIR = import.meta.dirname
const OUT = resolve(DIR, 'dist')

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
/* titles: keep hyphenated words like 4-bit on one line */
const tt = s => esc(s).replace(/\S+-\S+/g, w => `<span class="nw">${w}</span>`)
const figNo = n => 'FIG. ' + String(n).padStart(2, '0')

/* posts, newest figure first */
const posts = readdirSync(resolve(DIR, 'posts')).filter(f => f.endsWith('.md')).map(f => {
  const m = readFileSync(resolve(DIR, 'posts', f), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new Error(`posts/${f}: no front matter`)
  const meta = {}
  const qa = []
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/); if (!kv) continue
    if (kv[1] === 'qa') qa.push(kv[2].split(' | ').map(t => t.trim())) // qa: Question? | Answer
    else meta[kv[1]] = kv[2].trim()
  }
  for (const k of ['title', 'date', 'summary', 'fig']) if (!meta[k]) throw new Error(`posts/${f}: front matter needs ${k}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`posts/${f}: date must be YYYY-MM-DD`)
  const words = m[2].split(/\s+/).filter(Boolean).length
  return { slug: f.replace(/\.md$/, ''), ...meta, qa, description: meta.description || meta.summary, fig: Number(meta.fig), draft: meta.draft === 'true',
    tags: (meta.tags || '').split(',').map(t => t.trim()).filter(Boolean), html: marked.parse(m[2], { async: false }),
    words, mins: Math.max(1, Math.round(words / 220)) }
}).filter(p => !p.draft).sort((a, b) => b.fig - a.fig)

/* structured data: the same person as on iamabhinay.com, so search engines and AI assistants join the two sites */
const person = { '@type': 'Person', '@id': `${HOME}/#person`, name: NAME, url: HOME, jobTitle: 'Product AI Engineer',
  address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressCountry: 'IN' },
  worksFor: { '@id': `${HOME}/#asbl` }, sameAs: ['https://github.com/abhinay-hat', 'https://www.linkedin.com/in/abhinay-padidam', HOME] }
const orgs = [
  { '@type': 'Organization', '@id': `${HOME}/#asbl`, name: 'ASBL', address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressCountry: 'IN' } },
  { '@type': 'Organization', '@id': `${HOME}/#delta`, name: 'Delta Analytics', url: 'https://deltaanalytics.ai' },
]
const blogNode = { '@type': 'Blog', '@id': `${SITE}/#blog`, name: 'Figures', url: SITE, description: LEDE, inLanguage: 'en', author: { '@id': `${HOME}/#person` } }
const posting = p => ({ '@type': 'BlogPosting', '@id': `${SITE}/${p.slug}/#post`, headline: p.title, description: p.summary,
  datePublished: p.date, dateModified: p.date, url: `${SITE}/${p.slug}/`, wordCount: p.words, keywords: p.tags.join(', '),
  author: { '@id': `${HOME}/#person` }, isPartOf: { '@id': `${SITE}/#blog` }, image: `${SITE}/art/figures.webp` })

/* questions at the end of the index page, sent as FAQPage data too */
const QA = [
  ['What is Figures?', `${NAME}'s writing. Each figure is one real problem, the system he built to solve it, and what he measured.`],
  ['Why is it called Figures?', 'The posts are numbered like the drawings in a patent, FIG. 01, FIG. 02, matching the drawings on his portfolio. Figures also means numbers, and every post reports what was measured.'],
  ['Who writes it?', `${NAME}, a Product AI Engineer in Hyderabad, India, who builds the systems the posts are about. His work is at ${HOME}.`],
  ['What does it cover?', 'The systems behind his work: questions over spreadsheets (plumb), speech and dubbing (Voice-Dub), document extraction (DocuMind), small models on phones, coding agents, and marketplace data pipelines.'],
  ['Who is it for?', 'Engineers building AI systems, and the people who hire them.'],
  ['Why trust the numbers?', 'Each figure says where its numbers come from: the test set, the device, the model and the date it was measured, and what was not checked.'],
  ['How do I follow it?', `With the RSS feed at ${SITE}/feed.xml.`],
]
const faqLd = (id, qa) => ({ '@type': 'FAQPage', '@id': id, mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
const faqHtml = (title, qa) => `<section class="qa" aria-labelledby="h-qa">
  <h2 id="h-qa">${esc(title)}</h2>
  ${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n  ')}
</section>`
const faq = faqLd(`${SITE}/#faq`, QA)

function page({ path, title, desc, graph, article, body }) {
  const url = SITE + path
  const ld = { '@context': 'https://schema.org', '@graph': [person, ...orgs, blogNode, ...graph] }
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="${NAME}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/rss+xml" title="${esc(TITLE)}" href="${SITE}/feed.xml">
<meta property="og:type" content="${article ? 'article' : 'website'}">${article ? `
<meta property="article:published_time" content="${article}T00:00:00+05:30">` : ''}
<meta property="og:site_name" content="Figures">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#F2F2EE">
<link rel="preload" href="/fonts/big-shoulders-display-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top">
  <a class="mark" href="/">Figures</a>
  <nav aria-label="Site"><a href="/feed.xml">RSS</a><a href="${HOME}">${NAME} ↗</a></nav>
</header>
<main>
${body}
</main>
<footer class="foot">
  <p><b>Figures</b> is written by <a href="${HOME}">${NAME}</a>, Product AI Engineer in Hyderabad, India, who builds AI systems like plumb, Voice-Dub and DocuMind.</p>
  <p class="go"><a href="${HOME}/build">Let's build with him: a full-time role, consulting, or a freelance project</a><a href="mailto:${EMAIL}">${EMAIL}</a><a href="/feed.xml">RSS</a></p>
  <p class="gen">The drawing on this site was generated with Magnific. It is not a photo.</p>
</footer>
</body>
</html>
`
}

const row = p => `<li><a href="/${p.slug}/">
  <span class="no">${figNo(p.fig)}</span>
  <b>${tt(p.title)}</b>
  <span class="sum">${esc(p.summary)}</span>
  <span class="meta"><time datetime="${p.date}">${day(p.date)}</time> · ${p.mins} min read</span>
</a></li>`

const index = page({
  path: '/', title: `Figures: AI systems for real problems, by ${NAME}`,
  desc: `Figures by ${NAME}: one real problem per post, the AI system built to solve it, and what was measured, from spreadsheet Q&A to speech and small models.`,
  graph: [{ '@type': 'CollectionPage', '@id': `${SITE}/#page`, url: `${SITE}/`, name: 'Figures', isPartOf: { '@id': `${SITE}/#blog` }, about: { '@id': `${HOME}/#person` } },
    { ...blogNode, blogPost: posts.map(p => ({ '@id': `${SITE}/${p.slug}/#post` })) }, ...posts.map(posting), faq],
  body: `<section class="hero">
  <img class="art" src="/art/figures.webp" alt="" aria-hidden="true" width="900" height="1125">
  <h1>Figures</h1>
  <p class="lede">Numbered like the drawings in a patent. Each figure is one real problem, the system I built to solve it, and what I measured. Written for engineers and the people who hire them.</p>
  <p class="how">Every figure follows the same order: the problem, the system built for it, what was measured and on what device or data, and what is not done yet. The numbers come with their source.</p>
  <p class="by">By <a href="${HOME}">${NAME}</a>, Product AI Engineer, Hyderabad</p>
</section>
<ol class="list" aria-label="All figures">
${posts.map(row).join('\n')}
</ol>
${faqHtml('Questions about Figures', QA)}`,
})

const post = (p, i) => {
  const older = posts[i + 1], newer = posts[i - 1]
  return page({
    path: `/${p.slug}/`, title: `${p.title} | Figures`, desc: p.description, article: p.date,
    graph: [posting(p), ...(p.qa.length ? [faqLd(`${SITE}/${p.slug}/#faq`, p.qa)] : [])],
    body: `<article class="post">
  <header>
    <p class="kick"><a href="/">Figures</a> <span>${figNo(p.fig)}</span></p>
    <h1>${tt(p.title)}</h1>
    <p class="lede">${esc(p.summary)}</p>
    <p class="meta"><time datetime="${p.date}">${day(p.date)}</time> · ${p.mins} min read${p.tags.length ? ' · ' + p.tags.map(esc).join(', ') : ''}</p>
  </header>
  <div class="prose">
${p.html}
  </div>
  ${p.qa.length ? faqHtml(`Questions about ${figNo(p.fig)}`, p.qa) : ''}
  <nav class="pager" aria-label="More figures">${older ? `<a href="/${older.slug}/"><span>${figNo(older.fig)}</span>${esc(older.title)}</a>` : '<span></span>'}${newer ? `<a class="nx" href="/${newer.slug}/"><span>${figNo(newer.fig)}</span>${esc(newer.title)}</a>` : ''}</nav>
</article>`,
  })
}

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(TITLE)}</title>
    <link>${SITE}/</link>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>${esc(LEDE)}</description>
    <language>en-IN</language>
${posts.map(p => `    <item>
      <title>${esc(figNo(p.fig) + ': ' + p.title)}</title>
      <link>${SITE}/${p.slug}/</link>
      <guid isPermaLink="true">${SITE}/${p.slug}/</guid>
      <pubDate>${new Date(p.date + 'T00:00:00Z').toUTCString()}</pubDate>
      <description>${esc(p.summary)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`

const notFound = page({ path: '/404', title: 'Not found | Figures', desc: 'This figure does not exist.', graph: [],
  body: `<section class="hero lost"><h1>No such figure</h1><p class="lede">It may have moved. <a href="/">All figures</a></p></section>` })

rmSync(OUT, { recursive: true, force: true })
cpSync(resolve(DIR, 'public'), OUT, { recursive: true })
cpSync(resolve(DIR, 'style.css'), resolve(OUT, 'style.css'))
writeFileSync(resolve(OUT, 'index.html'), index)
posts.forEach((p, i) => { mkdirSync(resolve(OUT, p.slug), { recursive: true }); writeFileSync(resolve(OUT, p.slug, 'index.html'), post(p, i)) })
writeFileSync(resolve(OUT, '404.html'), notFound)
writeFileSync(resolve(OUT, 'feed.xml'), feed)
writeFileSync(resolve(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${posts[0]?.date || ''}</lastmod></url>
${posts.map(p => `  <url><loc>${SITE}/${p.slug}/</loc><lastmod>${p.date}</lastmod></url>`).join('\n')}
</urlset>
`)
writeFileSync(resolve(OUT, 'robots.txt'), `# Search engines and AI assistants are welcome to read and cite Figures.
User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`)
writeFileSync(resolve(OUT, 'llms.txt'), `# Figures

> ${LEDE} Written by ${NAME}, a Product AI Engineer in Hyderabad, India (${HOME}).

## Figures
${posts.map(p => `- [${figNo(p.fig)}: ${p.title}](${SITE}/${p.slug}/): ${p.summary}`).join('\n')}

## About the author
- [${NAME}](${HOME}): portfolio, projects and ways to work together.
- Feed: ${SITE}/feed.xml
`)
console.log(`built ${posts.length} figures into dist/`)
