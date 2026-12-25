/* The content security policy of the site. GitHub Pages cannot send response headers, so every page carries the policy in a <meta> tag,
   written by dev/build-meta.js. A page may run the scripts of this site, the three short inline scripts below by their fingerprint,
   and the visit counter. Style attributes stay allowed: the pictures place their parts with them, and they cannot run code.
   A <meta> policy cannot stop another site from framing a page. That needs a header, so it waits for a host that sends headers. */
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
    "connect-src 'self' " + COUNTER,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
  return cached;
}
const TAG = /[ \t]*<meta http-equiv="Content-Security-Policy" content="[^"]*">\n/;
/* the page with the policy right after its character set, so it is in force before anything else loads */
function secure(html) {
  const bare = html.replace(TAG, '');
  if (!/<meta charset="utf-8">\n/i.test(bare)) throw new Error('a page needs <meta charset="utf-8"> on its own line');
  return bare.replace(/([ \t]*)(<meta charset="utf-8">\n)/i, (all, space, tag) => space + tag + space + '<meta http-equiv="Content-Security-Policy" content="' + policy() + '">\n');
}
module.exports = { policy, secure, inline };
