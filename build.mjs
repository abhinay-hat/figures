/* Figures: a static blog. posts/<slug>.md (front matter, then Markdown) become
   dist/index.html, dist/<slug>/index.html, dist/about/index.html, feed.xml, sitemap.xml, robots.txt and llms.txt.
   Front matter, one per line:
     title, date (YYYY-MM-DD), summary, description (120-165 chars, for search), tags (comma list),
     fig (its FIG. number), takeaway (one sentence), draft (true keeps it out),
     source: Label | https://link     (repeatable; the "How this was measured" box)
     qa: Question? | Answer           (repeatable; questions at the end, sent as FAQPage data) */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { marked } from 'marked'

const SITE = 'https://figures.iamabhinay.com'
const HOME = 'https://www.iamabhinay.com'
const NAME = 'Abhinay Reddy Padidam'
const EMAIL = 'abhinaypadidam97@gmail.com'
const GITHUB = 'https://github.com/abhinay-hat'
const LINKEDIN = 'https://www.linkedin.com/in/abhinay-padidam'
const TITLE = `Figures, by ${NAME}`
const LEDE = 'An engineering blog about building AI systems that hold up in real use. Each post takes one real problem, shows the system built for it, and gives the numbers that were measured.'
const DIR = import.meta.dirname
const OUT = resolve(DIR, 'dist')

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const figNo = n => 'FIG. ' + String(n).padStart(2, '0')
const slugify = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;|[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-')
/* titles: keep hyphenated words like 4-bit on one line */
const tt = s => esc(s).replace(/\S+-\S+/g, w => `<span class="nw">${w}</span>`)

/* section headings get ids, so the "On this page" list can link to them */
marked.use({ renderer: { heading({ tokens, depth }) { const t = this.parser.parseInline(tokens); return `<h${depth} id="${slugify(t)}">${t}</h${depth}>\n` } } })

/* posts, newest figure first */
const posts = readdirSync(resolve(DIR, 'posts')).filter(f => f.endsWith('.md')).map(f => {
  const m = readFileSync(resolve(DIR, 'posts', f), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new Error(`posts/${f}: no front matter`)
  const meta = {}, qa = [], sources = []
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/); if (!kv) continue
    if (kv[1] === 'qa') qa.push(kv[2].split(' | ').map(t => t.trim()))
    else if (kv[1] === 'source') { const [label, href] = kv[2].split(' | ').map(t => t.trim()); sources.push({ label, href }) }
    else meta[kv[1]] = kv[2].trim()
  }
  for (const k of ['title', 'date', 'summary', 'fig']) if (!meta[k]) throw new Error(`posts/${f}: front matter needs ${k}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`posts/${f}: date must be YYYY-MM-DD`)
  const html = marked.parse(m[2], { async: false })
  const words = m[2].split(/\s+/).filter(Boolean).length
  const slug = f.replace(/\.md$/, ''), svgFile = resolve(DIR, 'figs', slug + '.svg')
  return { slug, ...meta, qa, sources, svg: existsSync(svgFile) ? readFileSync(svgFile, 'utf8') : '', description: meta.description || meta.summary, fig: Number(meta.fig),
    draft: meta.draft === 'true', tags: (meta.tags || '').split(',').map(t => t.trim()).filter(Boolean), html, words,
    mins: Math.max(1, Math.round(words / 220)), toc: [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map(x => [x[1], x[2]]) }
}).filter(p => !p.draft).sort((a, b) => b.fig - a.fig)

/* structured data: the same person as on iamabhinay.com, so search engines and AI assistants join the two sites */
const person = { '@type': 'Person', '@id': `${HOME}/#person`, name: NAME, url: HOME, jobTitle: 'Product AI Engineer',
  address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressCountry: 'IN' },
  worksFor: { '@id': `${HOME}/#asbl` }, sameAs: [GITHUB, LINKEDIN, HOME, 'https://huggingface.co/PadidamAbhinay'] }
const orgs = [
  { '@type': 'Organization', '@id': `${HOME}/#asbl`, name: 'ASBL', address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressCountry: 'IN' } },
  { '@type': 'Organization', '@id': `${HOME}/#delta`, name: 'Delta Analytics', url: 'https://deltaanalytics.ai' },
]
const blogNode = { '@type': 'Blog', '@id': `${SITE}/#blog`, name: 'Figures', url: SITE, description: LEDE, inLanguage: 'en', author: { '@id': `${HOME}/#person` } }
const posting = p => ({ '@type': 'BlogPosting', '@id': `${SITE}/${p.slug}/#post`, headline: p.title, description: p.summary,
  datePublished: p.date, dateModified: p.date, url: `${SITE}/${p.slug}/`, wordCount: p.words, keywords: p.tags.join(', '),
  author: { '@id': `${HOME}/#person` }, isPartOf: { '@id': `${SITE}/#blog` }, image: `${SITE}/og.png` })
const faqLd = (id, qa) => ({ '@type': 'FAQPage', '@id': id, mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
const crumbs = items => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) })

/* questions on the home page */
const QA = [
  ['What is Figures?', `An engineering blog by ${NAME}, a Product AI Engineer in Hyderabad, India. Each post takes one real problem, shows the system he built for it, and gives the numbers he measured.`],
  ['Why is it called Figures?', 'Two reasons. Posts are numbered like the drawings in a patent (FIG. 01, FIG. 02), matching the drawings on his portfolio. And figures means numbers: every post reports what was measured, and where the numbers come from.'],
  ['What does it cover?', 'The systems behind his work: questions over spreadsheets (plumb), speech and dubbing (Voice-Dub), document extraction (DocuMind), small models on phones, coding agents, and marketplace data pipelines.'],
  ['Who is it for?', 'Engineers building AI systems, and the people who hire them.'],
  ['How do I get new posts?', `Add ${SITE}/feed.xml to any RSS reader (Feedly, Inoreader, NetNewsWire), or follow him on LinkedIn, where new posts are shared.`],
]

const avatar = (size = '') => `<span class="av${size}" aria-hidden="true">ARP</span>`
const bio = `Product AI Engineer in Hyderabad, India. Founding AI engineer at Delta Analytics (crawlers across 12 marketplaces, 22 purchase-order extractors in production since January 2025), now an AI Product Engineer at ASBL. He builds systems like plumb, Voice-Dub and DocuMind, and has shipped work for 11 brands.`

function page({ path, title, desc, graph, article, body, cls = '' }) {
  const url = SITE + path
  const ld = { '@context': 'https://schema.org', '@graph': [person, ...orgs, blogNode, ...graph] }
  const here = p => path === p ? ' aria-current="page"' : ''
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
<meta property="article:published_time" content="${article}T00:00:00+05:30">
<meta property="article:author" content="${HOME}">` : ''}
<meta property="og:site_name" content="Figures">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F2F2EE" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121212" media="(prefers-color-scheme: dark)">
<link rel="preload" href="/fonts/source-serif-4-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/big-shoulders-display-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="${cls}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="/"><b>Figures</b><span>by ${NAME}</span></a>
    <nav aria-label="Site">
      <a href="/"${here('/')}>Posts</a>
      <a href="/about/"${here('/about/')}>About</a>
      <a class="sub" href="/feed.xml">Subscribe</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <div class="who">${avatar()}<p><b>${NAME}</b>, Product AI Engineer in Hyderabad. <a href="/about/">More about him</a></p></div>
    <div class="cols">
      <p><b>Read</b><a href="/">All posts</a><a href="/about/">About Figures</a><a href="/feed.xml">RSS feed</a></p>
      <p><b>Work with him</b><a href="${HOME}" rel="me">Portfolio</a><a href="${HOME}/build">Let's build: a full-time role, consulting, or a freelance project</a><a href="mailto:${EMAIL}">${EMAIL}</a></p>
      <p><b>Elsewhere</b><a href="${GITHUB}" rel="me">GitHub</a><a href="${LINKEDIN}" rel="me">LinkedIn</a></p>
    </div>
    <p class="fine">Written by ${NAME}. The pen drawings were generated with Magnific and are not photos; the numbered figures are drawn from each post's own numbers. Spotted a wrong number? <a href="mailto:${EMAIL}?subject=Correction">Tell me</a> and the post will be corrected, with a dated note.</p>
  </div>
</footer>
${cls === 'is-post' ? `<script>
const tb = document.querySelector('.toc-m button'), tl = document.getElementById('toc-m-list')
tb?.addEventListener('click', () => { const open = tb.getAttribute('aria-expanded') !== 'true'; tb.setAttribute('aria-expanded', open); tl.hidden = !open })
tl?.addEventListener('click', e => { if (e.target.closest('a')) { tb.setAttribute('aria-expanded', 'false'); tl.hidden = true } })
document.querySelector('.share')?.addEventListener('click', async e => {
  const b = e.currentTarget, done = document.querySelector('.done'), url = location.href.split('#')[0]
  try {
    if (navigator.share) { await navigator.share({ title: b.dataset.title, url }); return }
    await navigator.clipboard.writeText(url); done.textContent = 'Link copied'
  } catch { done.textContent = navigator.share ? '' : 'Copy the address bar to share' }
  setTimeout(() => { done.textContent = '' }, 2500)
})
</script>` : ''}
</body>
</html>
`
}

const tags = p => p.tags.length ? `<span class="tags">${p.tags.map(esc).join(' · ')}</span>` : ''
const meta = p => `<span class="meta"><time datetime="${p.date}">${day(p.date)}</time> · ${p.mins} min read</span>`
const cover = p => p.svg ? `<div class="cover" aria-hidden="true">${p.svg.replace(/ id="[^"]+"/g, m => m.replace('"', '"c-')).replace(/url\(#/g, 'url(#c-').replace(/aria-labelledby="[^"]+"/, '')}</div>` : ''
const card = (p, big = false) => `<article class="card${big ? ' big' : ''}${p.svg ? ' has-cover' : ''}">
  ${cover(p)}
  <div class="card-t">
  <p class="top-line"><span class="fig">${figNo(p.fig)}</span>${tags(p)}</p>
  <h${big ? 2 : 3}><a href="/${p.slug}/">${tt(p.title)}</a></h${big ? 2 : 3}>
  <p class="sum">${esc(p.summary)}</p>
  <p class="foot-line">${meta(p)}<span class="go" aria-hidden="true">Read →</span></p>
  </div>
</article>`
const qaHtml = (title, qa) => `<section class="qa" aria-labelledby="h-qa">
  <h2 id="h-qa">${esc(title)}</h2>
  ${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n  ')}
</section>`

const index = page({
  path: '/', title: `Figures: AI systems for real problems, by ${NAME}`,
  desc: `An engineering blog by ${NAME}: one real problem per post, the AI system built to solve it, and the numbers that were measured.`,
  graph: [{ '@type': 'CollectionPage', '@id': `${SITE}/#page`, url: `${SITE}/`, name: 'Figures', isPartOf: { '@id': `${SITE}/#blog` }, about: { '@id': `${HOME}/#person` } },
    { ...blogNode, blogPost: posts.map(p => ({ '@id': `${SITE}/${p.slug}/#post` })) }, ...posts.map(posting), faqLd(`${SITE}/#faq`, QA)],
  body: `<section class="intro wrap">
  <div class="intro-text">
    <h1>Figures</h1>
    <p class="lede">${esc(LEDE)}</p>
    <p class="byline">${avatar()}<span>Written by <a href="/about/">${NAME}</a>, Product AI Engineer, Hyderabad</span></p>
  </div>
  <img class="art" src="/art/figures.webp" alt="" aria-hidden="true" width="900" height="1125">
</section>

<section class="format wrap" aria-label="How every post is written">
  <ol>
    <li><b>The problem</b><span>A real one, from a system that runs.</span></li>
    <li><b>The system</b><span>What was built, step by step.</span></li>
    <li><b>The numbers</b><span>What was measured, on what, and when.</span></li>
  </ol>
</section>

<section class="wrap posts" aria-labelledby="h-latest">
  <h2 class="label" id="h-latest">Latest post</h2>
  ${posts[0] ? card(posts[0], true) : '<p>The first post is on its way.</p>'}
  ${posts.length > 1 ? `<h2 class="label" id="h-all">Earlier posts</h2>
  <div class="grid">${posts.slice(1).map(p => card(p)).join('\n')}</div>` : ''}
</section>

<section class="wrap subscribe" aria-labelledby="h-sub">
  <h2 id="h-sub">Get new posts</h2>
  <p>There is no email list and no tracking. Add the feed to any RSS reader, or follow on LinkedIn, where new posts are shared.</p>
  <p class="btns"><a class="btn" href="/feed.xml">RSS feed</a><a class="btn ghost" href="${LINKEDIN}">LinkedIn</a></p>
</section>

<div class="wrap">${qaHtml('Questions', QA)}</div>`,
})

const about = page({
  path: '/about/', title: `About Figures and ${NAME}`,
  desc: `Who writes Figures, why it is called that, how every post is put together, and where the numbers come from. By ${NAME}, Product AI Engineer.`,
  graph: [{ '@type': 'AboutPage', '@id': `${SITE}/about/#page`, url: `${SITE}/about/`, name: 'About Figures', about: { '@id': `${HOME}/#person` },
    dateModified: posts[0]?.date },
    crumbs([['Figures', `${SITE}/`], ['About', `${SITE}/about/`]]), faqLd(`${SITE}/about/#faq`, QA)],
  body: `<article class="wrap narrow about">
  <p class="crumb"><a href="/">Figures</a> <span aria-hidden="true">/</span> About</p>
  <h1>About Figures</h1>
  <div class="author">${avatar(' lg')}<div><p class="name">${NAME}</p><p>${esc(bio)}</p><p class="links"><a href="${HOME}" rel="me">Portfolio</a><a href="${HOME}/build">Work with him</a><a href="${GITHUB}" rel="me">GitHub</a><a href="${LINKEDIN}" rel="me">LinkedIn</a></p></div></div>
  <div class="prose">
    <h2>What this is</h2>
    <p>Figures is where I write up the AI systems I build. Not tutorials and not news: each post is one real problem, the system I built for it, and the numbers I measured.</p>
    <h2>Why "Figures"</h2>
    <p>The drawings on my portfolio are in the style of patent drawings, and patents number their drawings FIG. 1, FIG. 2. The posts are numbered the same way. And figures means numbers, which is the point of every post.</p>
    <h2>How every post is put together</h2>
    <ul>
      <li><strong>The problem</strong>, from a system that runs, not a thought experiment.</li>
      <li><strong>The system</strong>, step by step, with links to the code or a live version where there is one.</li>
      <li><strong>The numbers</strong>, with what they were measured on: the test set, the device, the model and the date.</li>
      <li><strong>What is not done</strong>, said plainly.</li>
    </ul>
    <h2>Corrections</h2>
    <p>If a number is wrong, <a href="mailto:${EMAIL}?subject=Correction">email me</a>. The post gets corrected, with a dated note at the end saying what changed.</p>
    <h2>Get new posts</h2>
    <p>Add <a href="/feed.xml">the RSS feed</a> to any reader, or follow me on <a href="${LINKEDIN}">LinkedIn</a>.</p>
  </div>
  ${qaHtml('Questions', QA)}
</article>`,
})

const post = (p, i) => {
  const older = posts[i + 1], newer = posts[i - 1]
  const items = p.toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')
  const toc = p.toc.length > 1 ? `<nav class="toc" aria-label="On this page"><p>On this page</p><ol>${items}</ol></nav>` : ''
  const tocPhone = p.toc.length > 1 ? `<nav class="toc-m" aria-label="On this page"><button type="button" aria-expanded="false" aria-controls="toc-m-list">On this page · ${p.toc.length} sections</button><ol id="toc-m-list" hidden>${items}</ol></nav>` : ''
  return page({
    path: `/${p.slug}/`, title: `${p.title} | Figures`, desc: p.description, article: p.date, cls: 'is-post',
    graph: [posting(p), crumbs([['Figures', `${SITE}/`], [p.title, `${SITE}/${p.slug}/`]]), ...(p.qa.length ? [faqLd(`${SITE}/${p.slug}/#faq`, p.qa)] : [])],
    body: `<div class="progress" aria-hidden="true"></div>
<article class="wrap post">
  <header class="post-head">
    <p class="crumb"><a href="/">Figures</a> <span aria-hidden="true">/</span> ${figNo(p.fig)}</p>
    <h1>${tt(p.title)}</h1>
    <p class="lede">${esc(p.summary)}</p>
    <p class="byline">${avatar()}<span><a href="/about/">${NAME}</a><br>${meta(p)}</span></p>
    ${p.art ? `<img class="post-art" src="${esc(p.art)}" alt="" aria-hidden="true" width="900" height="900">` : ''}
    <p class="acts"><button type="button" class="share" data-title="${esc(p.title)}">Share</button><a href="#h-src">How it was measured</a><span class="done" role="status" aria-live="polite"></span></p>
  </header>
  <div class="post-body">
    <aside class="side">${toc}</aside>
    <div class="col">
      ${p.takeaway ? `<p class="takeaway"><b>The short answer</b>${tt(p.takeaway)}</p>` : ''}
      ${tocPhone}
      ${p.svg ? `<figure class="fg"><div class="fg-scroll" tabindex="0" role="group" aria-label="Figure 1, scrolls sideways on small screens">${p.svg}</div><p class="fg-hint" aria-hidden="true">Scroll sideways to see the whole figure →</p><figcaption><b>Figure 1.</b> ${esc(p.caption || '')}</figcaption></figure>` : ''}
      <div class="prose">
${p.html}
      </div>
      ${p.tags.length ? `<p class="chips" aria-label="Topics">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
      ${p.sources.length ? `<section class="sources" aria-labelledby="h-src"><h2 id="h-src">How this was measured</h2><ul>${p.sources.map(s => `<li>${s.href ? `<a href="${esc(s.href)}">${esc(s.label)}</a>` : esc(s.label)}</li>`).join('')}</ul></section>` : ''}
      <section class="author" aria-label="About the author">${avatar(' lg')}<div><p class="name">Written by ${NAME}</p><p>${esc(bio)}</p><p class="links"><a href="${HOME}" rel="me">Portfolio</a><a href="${HOME}/build">Work with him</a><a href="${GITHUB}" rel="me">GitHub</a><a href="${LINKEDIN}" rel="me">LinkedIn</a></p></div></section>
      ${p.qa.length ? qaHtml('Questions about this post', p.qa) : ''}
      <p class="fix">Spotted a wrong number? <a href="mailto:${EMAIL}?subject=${encodeURIComponent('Correction: ' + p.title)}">Tell me</a> and it will be corrected, with a dated note.</p>
      <nav class="pager" aria-label="More posts">${older ? `<a href="/${older.slug}/"><span>← Older · ${figNo(older.fig)}</span>${tt(older.title)}</a>` : '<span></span>'}${newer ? `<a class="nx" href="/${newer.slug}/"><span>Newer · ${figNo(newer.fig)} →</span>${tt(newer.title)}</a>` : `<a class="nx" href="/"><span>All posts →</span>Back to Figures</a>`}</nav>
    </div>
  </div>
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

const notFound = page({ path: '/404', title: 'Not found | Figures', desc: 'This page does not exist.', graph: [],
  body: `<section class="wrap narrow lost"><h1>Page not found</h1><p class="lede">It may have moved. <a href="/">See all posts</a>.</p></section>` })

rmSync(OUT, { recursive: true, force: true })
cpSync(resolve(DIR, 'public'), OUT, { recursive: true })
cpSync(resolve(DIR, 'style.css'), resolve(OUT, 'style.css'))
writeFileSync(resolve(OUT, 'index.html'), index)
mkdirSync(resolve(OUT, 'about'), { recursive: true }); writeFileSync(resolve(OUT, 'about', 'index.html'), about)
posts.forEach((p, i) => { mkdirSync(resolve(OUT, p.slug), { recursive: true }); writeFileSync(resolve(OUT, p.slug, 'index.html'), post(p, i)) })
writeFileSync(resolve(OUT, '404.html'), notFound)
writeFileSync(resolve(OUT, 'feed.xml'), feed)
writeFileSync(resolve(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${posts[0]?.date || ''}</lastmod></url>
  <url><loc>${SITE}/about/</loc></url>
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

## Posts
${posts.map(p => `- [${figNo(p.fig)}: ${p.title}](${SITE}/${p.slug}/): ${p.summary}`).join('\n')}

## About
- [About Figures](${SITE}/about/): who writes it, the format, and corrections.
- [${NAME}](${HOME}): portfolio, projects and ways to work together.
- Feed: ${SITE}/feed.xml
`)
console.log(`built ${posts.length} posts into dist/`)
