// A static server for the tests that serves the library the way GitHub Pages does: inside a project folder, and nowhere else.
// A link that loses the folder, or gains one, gets a real 404 here.
//   const { serve } = require('./server');  const s = await serve();  s.base = http://127.0.0.1:PORT/data-engineering-prep/  ...  s.close();
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PREFIX = '/data-engineering-prep/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.md': 'text/markdown', '.mjs': 'text/javascript; charset=utf-8', '.gz': 'application/gzip', '.zip': 'application/zip', '.py': 'text/x-python; charset=utf-8' };
exports.PREFIX = PREFIX;
exports.serve = async function (o) {
  o = o || {};
  const log = [];
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]), miss = why => {
      log.push({ path: p, status: 404 });
      /* inside the project folder GitHub Pages answers with the project's 404.html */
      const page = path.join(o.root || root, '404.html'), ours = p.startsWith(PREFIX) && fs.existsSync(page);
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); res.end(ours ? fs.readFileSync(page) : '<h1>404</h1>' + why);
    };
    if (p + '/' === PREFIX) { res.writeHead(301, { location: PREFIX }); return res.end(); }
    if (o.drop && o.drop(p)) return req.socket.destroy();                     /* a download that dies on the way */
    if (!p.startsWith(PREFIX)) return miss('outside the project folder');
    let f = path.join(o.root || root, p.slice(PREFIX.length));
    if (!f.startsWith(o.root || root)) return miss('outside the site');
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) { res.writeHead(301, { location: p + '/' }); return res.end(); } f = path.join(f, 'index.html'); }
    if (!fs.existsSync(f)) return miss('no such file');
    log.push({ path: p, status: 200, bytes: fs.statSync(f).size });
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    if (o.delay) return setTimeout(() => fs.createReadStream(f).pipe(res), o.delay(p) || 0);
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + srv.address().port;
  return { origin, base: origin + PREFIX, log, close: () => new Promise(r => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(r); }) };
};
