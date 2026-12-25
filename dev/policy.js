/* The content security policy of the site. GitHub Pages cannot send response headers, so every page carries the policy in a <meta> tag,
   written by dev/build-meta.js. A page may run the scripts of this site, the three short inline scripts below by their fingerprint,
   and the visit counter. Style attributes stay allowed: the pictures place their parts with them, and they cannot run code.
   A <meta> policy cannot stop another site from framing a page. That needs a header, so it waits for a host that sends headers.
   Chrome stops looking ahead for scripts once it meets a policy in a <meta> tag, and then fetches them one at a time: the SQL course
   took 11 seconds instead of 2.5 with 300 ms for each request. So a page with several scripts lists them as preloads, ahead of the policy. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), root = path.join(__dirname, '..');
const COUNTER = 'https://abidaziz.goatcounter.com';

/* the fingerprint of every inline script, with the first page that has it */
function inline() {
  const found = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (/^(\.|node_modules$|vendor$|dev$|docs$|verify$)/.test(e.name)) continue;
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.html$/.test(e.name)) {
        for (const m of fs.readFileSync(f, 'utf8').matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
          if (/\ssrc=|json/.test(m[1] || '')) continue;
          const hash = "'sha256-" + crypto.createHash('sha256').update(m[2]).digest('base64') + "'";
          found[hash] = found[hash] || path.relative(root, f);
        }
      }
    }
  })(root);
  return found;
}
let cached = null;
function policy() {
  if (!cached) cached = [
    "default-src 'self'",
    ["script-src 'self' https://gc.zgo.at"].concat(Object.keys(inline()).sort()).join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: " + COUNTER,
    "connect-src 'self' blob: " + COUNTER,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
  return cached;
}
const TAG = /[ \t]*<meta http-equiv="Content-Security-Policy" content="[^"]*">\n/;
const EARLY = /[ \t]*<link rel="preload" as="script" href="[^"]*" data-early>\n/g;
/* the page with the policy right after its character set and the preloads */
function secure(html) {
  const bare = html.replace(TAG, '').replace(EARLY, '');
  if (!/<meta charset="utf-8">\n/i.test(bare)) throw new Error('a page needs <meta charset="utf-8"> on its own line');
  const own = [...bare.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(u => !/^[a-z]+:/i.test(u));
  return bare.replace(/([ \t]*)(<meta charset="utf-8">\n)/i, (all, space, tag) => space + tag +
    (own.length > 2 ? own.map(u => space + '<link rel="preload" as="script" href="' + u + '" data-early>\n').join('') : '') +
    space + '<meta http-equiv="Content-Security-Policy" content="' + policy() + '">\n');
}
module.exports = { policy, secure, inline };
