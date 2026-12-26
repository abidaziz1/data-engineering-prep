// Tells Bing and the other IndexNow search engines which pages changed, so they can visit soon. Google does not
// take part. The key file at the site root is public by design: it shows that whoever sends a page also runs the site.
//   node dev/indexnow.js [--since <commit>] [--dry-run]
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const args = process.argv.slice(2);
const since = args.includes('--since') ? args[args.indexOf('--since') + 1] || '' : '';

const home = read('index.html').match(/<link rel="canonical" href="([^"]+)">/)[1];
const sitemap = read('sitemap.xml');
const all = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const keyFile = fs.readdirSync(ROOT).find(f => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('no IndexNow key file at the site root');
const fileOf = url => { const p = url.slice(home.length); return p === '' || p.endsWith('/') ? p + 'index.html' : p; };

const git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const known = /^[0-9a-f]{40}$/.test(since) && !/^0+$/.test(since);

/* The pages that changed since the last publish; every page when that cannot be told. A lesson page draws its
   content with the scripts in its own folder, so a change there counts even when the HTML stays the same. */
function changed() {
  if (!known) return all;
  try {
    const files = git(['diff', '--name-only', since, 'HEAD']).split('\n').filter(Boolean);
    return all.filter(u => {
      const page = fileOf(u), folder = page.slice(0, page.lastIndexOf('/') + 1);
      return files.includes(page) || (folder && files.some(f => f.startsWith(folder) && !f.endsWith('.html')));
    });
  } catch (e) { return all; }
}

/* pages that were in the last sitemap and are gone now: search engines should visit them and drop them */
function removed() {
  if (!known) return [];
  try {
    return [...git(['show', since + ':sitemap.xml']).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).filter(u => u.startsWith(home) && !all.includes(u));
  } catch (e) { return []; }
}

/* the host needs a minute or so to serve the new files; search engines must not be sent before that */
async function live(list) {
  const same = async (url, text) => { const r = await fetch(url, { cache: 'no-store' }); return r.ok && (await r.text()) === text; };
  for (let i = 0; i < 60; i++) {
    try {
      if (await same(home + keyFile, read(keyFile)) && await same(home + 'sitemap.xml', sitemap) && (!list.length || await same(list[0], read(fileOf(list[0]))))) return true;
    } catch (e) { /* not reachable yet */ }
    await new Promise(r => setTimeout(r, 15000));
  }
  return false;
}

(async () => {
  const list = changed(), gone = removed(), urlList = [...list, ...gone];
  if (!urlList.length) return console.log('no page changed, nothing to send');
  const body = { host: new URL(home).host, key: keyFile.slice(0, -4), keyLocation: home + keyFile, urlList };
  if (args.includes('--dry-run')) return console.log(`would send ${list.length} of ${all.length} pages and ${gone.length} removed ones:\n` + JSON.stringify(body, null, 1));
  if (!(await live(list))) { console.error('the new pages are not live at ' + home + ' yet, so nothing was sent'); process.exit(1); }
  const send = () => fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  let res = await send();
  if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 60000)); res = await send(); }
  // 200 means received, 202 means received while the key is still being checked. Neither means indexed.
  console.log(`IndexNow answered ${res.status} for ${urlList.length} pages`);
  if (res.status !== 200 && res.status !== 202) process.exit(1);
})();
