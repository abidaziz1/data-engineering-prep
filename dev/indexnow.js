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

/* the pages whose HTML changed since the last publish; every page when that cannot be told */
function changed() {
  if (!/^[0-9a-f]{40}$/.test(since) || /^0+$/.test(since)) return all;
  try {
    const files = new Set(execFileSync('git', ['diff', '--name-only', since, 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n'));
    return all.filter(u => files.has(fileOf(u)));
  } catch (e) { return all; }
}

/* the host needs a minute or so to serve the new files; search engines must not be sent before that */
async function live(list) {
  const same = async (url, text) => { const r = await fetch(url, { cache: 'no-store' }); return r.ok && (await r.text()) === text; };
  for (let i = 0; i < 60; i++) {
    try {
      if (await same(home + keyFile, read(keyFile)) && await same(home + 'sitemap.xml', sitemap) && await same(list[0], read(fileOf(list[0])))) return true;
    } catch (e) { /* not reachable yet */ }
    await new Promise(r => setTimeout(r, 15000));
  }
  return false;
}

(async () => {
  const list = changed();
  if (!list.length) return console.log('no page changed, nothing to send');
  const body = { host: new URL(home).host, key: keyFile.slice(0, -4), keyLocation: home + keyFile, urlList: list };
  if (args.includes('--dry-run')) return console.log(`would send ${list.length} of ${all.length} pages:\n` + JSON.stringify(body, null, 1));
  if (!(await live(list))) { console.error('the new pages are not live at ' + home + ' yet, so nothing was sent'); process.exit(1); }
  const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  console.log(`IndexNow answered ${res.status} for ${list.length} pages`);
  if (res.status !== 200 && res.status !== 202) process.exit(1);
})();
