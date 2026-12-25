/* Writes what a shared link and a search engine read: a title with the site name, the page's own address, preview tags with a picture,
   structured data for the front page and the courses (schema.org ItemList, Course, BreadcrumbList), and sitemap.xml.
     node dev/build-meta.js              writes the tags, the sitemap and robots.txt
     node dev/build-meta.js --pictures   also draws every picture again (needs Playwright)
     node dev/build-meta.js --check      changes nothing, and fails when something is out of date or missing
   The address and the name of the site are in dev/meta-config.js. */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), cfg = require('./meta-config.js'), { secure } = require('./policy.js');
const DIR = 'shared/assets/preview/', START = '  <!-- preview: written by dev/build-meta.js -->\n', END = '  <!-- /preview -->\n';
const esc = s => String(s).replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function pages() {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      const rel = d === '.' ? e.name : d + '/' + e.name;
      if (e.isDirectory()) { if (!['node_modules', '.git', 'vendor', 'dev', 'docs', 'verify'].includes(e.name)) walk(rel); }
      else if (e.name.endsWith('.html') && !cfg.skip.includes(rel)) out.push(rel);
    }
  })('.');
  return out.sort();
}
const address = rel => cfg.site + rel.replace(/(^|\/)index\.html$/, '$1');
const slug = rel => rel === 'index.html' ? 'front' : rel.replace(/\/index\.html$/, '').replace(/\.html$/, '').replace(/\//g, '-');
function read(html, rel) {
  const t = /<title>([\s\S]*?)<\/title>/.exec(html), d = /<meta name="description" content="([^"]*)">/.exec(html);
  if (!t || !d) throw new Error(rel + ' needs a <title> and a meta description');
  const suffix = ' | ' + cfg.name, full = plain(t[1].trim()), base = full.endsWith(suffix) ? full.slice(0, -suffix.length) : full;
  return { base, title: base.includes(cfg.name) ? base : base + suffix, desc: plain(d[1]) };
}
/* structured data: what the front page lists, and what each course page is. Only facts that the page itself shows. */
function courses() {
  const w = {};
  new Function('window', fs.readFileSync(path.join(root, 'shared/data/library.js'), 'utf8'))(w);
  return w.LIB.courses.map(c => c.href);
}
function facts(rel, m, url) {
  const list = courses(), who = { '@type': 'Organization', name: cfg.name, url: cfg.site };
  if (rel === 'index.html') return [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((href, i) => ({ '@type': 'ListItem', position: i + 1, url: address(href) })) }];
  if (!list.includes(rel)) return [];
  return [
    { '@context': 'https://schema.org', '@type': 'Course', name: m.base, description: m.desc, url, inLanguage: 'en', isAccessibleForFree: true, provider: who, offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'USD' } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: cfg.name, item: cfg.site }, { '@type': 'ListItem', position: 2, name: m.base }] }
  ];
}
/* the page with its title and its tags as they should be. Running it twice changes nothing more. */
function apply(page, rel) {
  const html = secure(page);
  if (cfg.skip.includes(rel)) return html;
  const from = html.indexOf(START), to = html.indexOf(END);
  let s = from >= 0 && to > from ? html.slice(0, from) + html.slice(to + END.length) : html;
  const m = read(s, rel), url = address(rel);
  s = s.replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + esc(m.title) + '</title>');
  const tags = [['link', 'rel="canonical" href="' + url + '"']];
  const og = (p, v) => tags.push(['meta', 'property="og:' + p + '" content="' + v + '"']);
  if (!/property="og:title"/.test(s)) { og('title', esc(m.base)); og('description', esc(m.desc)); og('type', 'website'); }
  og('site_name', esc(cfg.name)); og('url', url);
  og('image', cfg.site + DIR + slug(rel) + '.png'); og('image:width', '1200'); og('image:height', '630'); og('image:alt', esc(m.base));
  tags.push(['meta', 'name="twitter:card" content="summary_large_image"']);
  const data = facts(rel, m, url).map(o => '  <script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>\n').join('');
  const block = START + tags.map(t => '  <' + t[0] + ' ' + t[1] + '>\n').join('') + data + END;
  if (!/\n\s*<\/head>/.test(s)) throw new Error(rel + ' has no </head>');
  return s.replace(/<\/head>/, () => block + '</head>');
}
const sitemap = list => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + list.map(rel => '  <url><loc>' + address(rel) + '</loc></url>\n').join('') + '</urlset>\n';
const robots = () => 'User-agent: *\nAllow: /\nSitemap: ' + cfg.site + 'sitemap.xml\n';
const texts = list => { const o = {}; list.forEach(rel => { o[slug(rel)] = read(fs.readFileSync(path.join(root, rel), 'utf8'), rel).base; }); return JSON.stringify(o, null, 1) + '\n'; };

async function draw(list) {
  const { chromium } = require('playwright');
  const font = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'shared/assets/fonts', f)).toString('base64');
  const c = cfg.colors, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  fs.mkdirSync(path.join(root, DIR), { recursive: true });
  for (const rel of list) {
    const m = read(fs.readFileSync(path.join(root, rel), 'utf8'), rel);
    const title = rel === 'index.html' ? cfg.name : m.base;
    await p.setContent('<style>@font-face{font-family:M;font-weight:800;src:url(' + font('manrope-800.woff2') + ')}@font-face{font-family:D;font-weight:700;src:url(' + font('dm-sans-700.woff2') + ')}' +
      'html,body{margin:0;width:1200px;height:630px;background:' + c.back + '}main{position:absolute;inset:36px;background:' + c.card + ';color:' + c.ink + ';border-radius:28px;padding:56px 64px;display:flex;flex-direction:column;box-sizing:border-box}' +
      'b{font:800 34px M;color:' + c.mark + '}h1{flex:1;display:flex;align-items:center;margin:0;font:800 84px/1.12 M;letter-spacing:-1px}p{margin:0;font:700 30px/1.35 D}</style>' +
      '<main><b>' + esc(cfg.name) + '</b><h1><span>' + esc(title) + '</span></h1><p>' + esc(cfg.line) + '</p></main>');
    await p.evaluate(async () => {
      await document.fonts.ready;
      const h = document.querySelector('h1'), t = h.firstChild; let size = 84;
      while ((t.getBoundingClientRect().height > h.clientHeight - 20 || t.getBoundingClientRect().width > h.clientWidth) && size > 36) h.style.fontSize = (size -= 4) + 'px';
    });
    await p.screenshot({ path: path.join(root, DIR, slug(rel) + '.png') });
  }
  await b.close();
}
/* the pages that search engines skip still need the security policy */
const hidden = () => cfg.skip.filter(rel => fs.existsSync(path.join(root, rel)));

/* what is wrong or out of date; an empty list means all is well */
function problems() {
  const list = pages(), bad = [], seen = {};
  const file = (f, want) => { const p = path.join(root, f); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== want) bad.push('out of date: ' + f); };
  for (const rel of list) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    if (apply(html, rel) !== html) bad.push('tags out of date: ' + rel);
    const m = read(html, rel);
    if (seen[m.title]) bad.push('the same title on ' + seen[m.title] + ' and ' + rel + ': ' + m.title);
    seen[m.title] = rel;
    const png = path.join(root, DIR, slug(rel) + '.png');
    if (!fs.existsSync(png)) bad.push('no picture: ' + DIR + slug(rel) + '.png');
    else { const h = fs.readFileSync(png).subarray(0, 24); if (h.readUInt32BE(16) !== 1200 || h.readUInt32BE(20) !== 630) bad.push('wrong size: ' + DIR + slug(rel) + '.png'); }
  }
  for (const rel of hidden()) { const html = fs.readFileSync(path.join(root, rel), 'utf8'); if (apply(html, rel) !== html) bad.push('policy out of date: ' + rel); }
  file('sitemap.xml', sitemap(list));
  if (cfg.robots) file('robots.txt', robots());
  file(DIR + 'titles.json', texts(list));      /* a title that changed means a picture that is old */
  return bad;
}

module.exports = { apply, pages, address, slug, problems };

if (require.main === module) (async () => {
  if (process.argv.includes('--check')) {
    const bad = problems(); bad.forEach(b => console.log(b));
    console.log(bad.length ? 'run node dev/build-meta.js --pictures' : 'preview tags, pictures and sitemap are up to date: ' + pages().length + ' pages');
    process.exit(bad.length ? 1 : 0);
  }
  const list = pages(); let n = 0;
  for (const rel of list.concat(hidden())) { const f = path.join(root, rel), old = fs.readFileSync(f, 'utf8'), now = apply(old, rel); if (now !== old) { fs.writeFileSync(f, now); n++; } }
  fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap(list));
  if (cfg.robots) fs.writeFileSync(path.join(root, 'robots.txt'), robots());
  if (process.argv.includes('--pictures')) { await draw(list); fs.writeFileSync(path.join(root, DIR, 'titles.json'), texts(list)); console.log('drew ' + list.length + ' pictures'); }
  console.log(list.length + ' pages, ' + n + ' changed');
})();
