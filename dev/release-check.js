// Reads every page in sitemap.xml and reports what a search engine, a shared link or a visitor would trip over.
//   node dev/release-check.js            the files in this folder, before a release
//   node dev/release-check.js --live     the published site, after it (also says which pages differ from this folder)
// Checks: the page answers without a redirect, one main heading, words without scripts, a title and description of its
// own, the canonical address, no noindex, share tags and a 1200x630 picture, structured data that parses, links and
// files that exist, jump targets on pages that hold them in the file, and video pages with their video, picture and story.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
const root = path.join(__dirname, '..');
const SITE = require('./meta-config.js').site;
const live = process.argv.includes('--live');
// pages whose jump targets are in the file itself; elsewhere a script builds them and a browser test has to check
const STATIC_IDS = /\/(interview-questions|guides|certificates|glossary)\/|\/watch\/[\w-]+\/(index\.html)?$/;

const run = (cmd, args) => new Promise(done => execFile(cmd, args, { maxBuffer: 64e6 }, (err, out) => done(out || '')));
const pool = async (items, fn) => { const queue = items.slice(); await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await fn(queue.shift()); })); };
const fileFor = url => {
  const u = new URL(url);
  if (!url.startsWith(SITE)) return null;
  let rel = decodeURIComponent(u.pathname.slice(new URL(SITE).pathname.length));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  return path.join(root, rel);
};
const local = url => { const f = fileFor(url); return f && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };

const problems = {}, note = (kind, what) => (problems[kind] = problems[kind] || []).push(what);
const noData = [];   // worth knowing, not a fault: search engines need none of it to list a page
const short = url => url.replace(SITE, '/');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
let n = 0;
async function get(url) {
  if (!live) { const f = local(url); return f ? { status: 200, body: fs.readFileSync(f, 'utf8'), final: url } : { status: 404, body: '', final: url }; }
  const out = path.join(tmp, 'p' + n++);
  const [status, final] = (await run('curl', ['-s', '-L', '--max-time', '60', '-o', out, '-w', '%{http_code} %{url_effective}', url])).split(' ');
  const body = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  return { status: Number(status) || 0, body, final: final || url };
}
const exists = new Map();
async function there(url) {
  if (exists.has(url)) return exists.get(url);
  const ask = head => run('curl', ['-s', ...head, '-L', '--max-time', '60', '-o', '/dev/null', '-w', '%{http_code}', url]).then(s => s === '200');
  /* a second, full request before anything is called broken: a single request can fail on the way */
  const p = live ? ask(['-I']).then(found => found || ask([])) : Promise.resolve(!!local(url));
  exists.set(url, p);
  return p;
}

const strip = html => html.replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<style\b[\s\S]*?<\/style>/g, ' ');
const words = html => {
  const main = /<main\b[\s\S]*<\/main>/.exec(html) || /<body\b[\s\S]*<\/body>/.exec(html);
  return strip(main ? main[0] : html).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(w => /\w/.test(w)).length;
};
const one = (html, re) => (re.exec(html) || [])[1];
const unescape = s => s === undefined ? s : s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const pngSize = f => { const b = fs.readFileSync(f); return b.length > 24 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : [0, 0]; };

(async () => {
  const map = await get(SITE + 'sitemap.xml');
  const pages = [...map.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
  if (map.status !== 200 || !pages.length) { console.error('no sitemap at ' + SITE + 'sitemap.xml (' + map.status + ')'); process.exit(1); }
  const seen = { title: new Map(), description: new Map() }, bodies = new Map(), differs = [];
  await pool(pages, async url => {
    const r = await get(url);
    bodies.set(url, r.body);
    if (r.status !== 200) return note('page does not answer', short(url) + ' ' + r.status);
    if (r.final !== url) note('sitemap address redirects', short(url) + ' to ' + short(r.final));
    if (live) { const f = local(url); if (!f || fs.readFileSync(f, 'utf8') !== r.body) differs.push(short(url)); }
  });

  for (const url of pages) {
    const html = bodies.get(url), at = short(url);
    if (!html) continue;
    const head = one(html, /<head>([\s\S]*?)<\/head>/) || '';
    const title = unescape(one(head, /<title>([^<]*)<\/title>/)), description = unescape(one(head, /<meta name="description" content="([^"]*)"/));
    for (const [kind, value] of [['title', title], ['description', description]]) {
      if (!value) note('no ' + kind, at);
      else if (seen[kind].has(value)) note('same ' + kind + ' as another page', at + ' and ' + seen[kind].get(value));
      else seen[kind].set(value, at);
    }
    if (description && description.length > 200) note('description over 200 characters', at + ' ' + description.length);
    const canonical = one(head, /<link rel="canonical" href="([^"]*)"/);
    if (canonical !== url) note('canonical differs from the sitemap', at + ' says ' + canonical);
    if (/<meta name="robots" content="[^"]*noindex/.test(head)) note('noindex on a sitemap page', at);
    const h1 = [...strip(html).matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].filter(m => m[1].replace(/<[^>]+>/g, '').trim());
    if (h1.length !== 1) note('main headings not exactly one', at + ' has ' + h1.length);
    if (words(html) < 30) note('under 30 words without scripts', at + ' ' + words(html));

    for (const tag of ['og:title', 'og:description', 'og:image']) if (!one(head, new RegExp('<meta property="' + tag + '" content="([^"]*)"'))) note('share tag missing', at + ' ' + tag);
    const image = one(head, /<meta property="og:image" content="([^"]*)"/);
    if (image) {
      if (!await there(image)) note('share picture missing', at + ' ' + short(image));
      const f = local(image);
      if (f && String(pngSize(f)) !== '1200,630') note('share picture is not 1200x630', short(image) + ' ' + pngSize(f).join('x'));
    }
    const data = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
    if (!data.length) noData.push(at);
    for (const block of data) {
      let item;
      try { item = JSON.parse(block); } catch (e) { note('structured data does not parse', at); continue; }
      if (item['@type'] === 'VideoObject') {
        for (const file of [].concat(item.contentUrl, item.thumbnailUrl)) if (!file || !await there(file)) note('video file or picture missing', at + ' ' + file);
        if (!/<h2[^>]*>The story in words<\/h2>/.test(html)) note('video page without its written story', at);
      }
    }

    /* links, files and jump targets */
    const refs = [...strip(html).matchAll(/\s(?:href|src|poster)="([^"]+)"/g), ...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map(m => unescape(m[1]));
    for (const ref of refs) {
      if (/^(mailto:|data:|javascript:|#!)/.test(ref)) continue;
      const to = new URL(ref, url);
      if (to.origin !== new URL(SITE).origin) continue;
      const target = to.origin + to.pathname;
      if (!target.startsWith(SITE)) { note('link leaves the site folder', at + ' ' + ref); continue; }
      if (!await there(target)) { note('broken link or file', at + ' ' + ref); continue; }
      const hash = decodeURIComponent(to.hash.slice(1));
      if (hash && STATIC_IDS.test(to.pathname) && /^[\w-]+$/.test(hash)) {
        const body = bodies.get(target) || bodies.get(target.replace(/index\.html$/, '')) || (local(target) ? fs.readFileSync(local(target), 'utf8') : '');
        if (body && !body.includes('id="' + hash + '"')) note('jump target missing', at + ' ' + ref);
      }
    }
  }
  if (new URL(SITE).pathname === '/') {
    const robots = await get(SITE + 'robots.txt');
    if (robots.status !== 200 || !robots.body.includes(SITE + 'sitemap.xml')) note('robots.txt does not name the sitemap', String(robots.status));
  }
  fs.rmSync(tmp, { recursive: true, force: true });

  console.log((live ? 'live ' : 'local ') + SITE + ': ' + pages.length + ' pages in the sitemap');
  if (live) console.log(differs.length ? differs.length + ' pages differ from this folder, for example ' + differs.slice(0, 3).join(' ') : 'every page is the same as in this folder');
  const kinds = Object.keys(problems).sort();
  for (const kind of kinds) console.log('\n' + kind + ' (' + problems[kind].length + ')\n  ' + problems[kind].slice(0, 12).join('\n  ') + (problems[kind].length > 12 ? '\n  ...' : ''));
  if (noData.length) console.log('\n' + noData.length + ' pages have no structured data: ' + noData.join(' '));
  console.log('\n' + (kinds.length ? kinds.length + ' kinds of problem' : 'no problems'));
  process.exit(kinds.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
