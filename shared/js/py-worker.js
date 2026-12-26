/* Runs the Python of a learner inside a worker, so that a loop without an end cannot freeze the page. The engine is Pyodide: the normal Python of python.org (CPython),
   compiled for the browser. shared/js/py-lab.js starts this file on the first Run, and ends it when the code does not stop. Nothing is sent anywhere. The only files that it
   loads are shared/vendor/pyodide (about 6 MB, and the browser keeps them), shared/vendor/tzdata and shared/js/py-check.py.

   A job has an id, the code, the tests of the round and script (true when the answer is a whole script). py-check.py runs them and says what came back.
   Messages to the page: { load: bytes so far } while it loads, { ready: version of Python }, { id, out, ms } for each job, { id, broken } when the runner itself was damaged,
   and { failed: why } when Python cannot start here. */
import { loadPyodide, version } from '../vendor/pyodide/pyodide.mjs';
const VENDOR = new URL('../vendor/pyodide/', import.meta.url).href, WASM = VENDOR + 'pyodide.asm.wasm', LIBRARY = VENDOR + 'python_stdlib.zip';
const load = self.fetch.bind(self);

let bytes = 0;
/* the same answer of the server, and every part of it is counted on the way */
async function counted(url, type) {
  const r = await load(url);
  if (!r.ok) throw new Error(r.status + ' for ' + url);
  const from = r.body.getReader(), first = await from.read();
  const count = p => { bytes += p.length; postMessage({ load: bytes }); };
  const body = new ReadableStream({
    start(to) { if (first.done) to.close(); else { count(first.value); to.enqueue(first.value); } },
    async pull(to) { const p = await from.read(); if (p.done) to.close(); else { count(p.value); to.enqueue(p.value); } }
  });
  /* pyodide.asm.wasm.gz is packed to a third. Most servers send it as it is, and some unpack it on the way, so look at the first two bytes. */
  const packed = !first.done && first.value[0] === 0x1f && first.value[1] === 0x8b;
  return new Response(packed ? body.pipeThrough(new DecompressionStream('gzip')) : body, { headers: { 'content-type': type } });
}
/* Pyodide asks for pyodide.asm.wasm. The library has it only as .gz, because GitHub Pages does not pack this type of file. */
self.fetch = (what, how) => {
  const url = String((what && what.url) || what);
  return url === WASM ? counted(WASM + '.gz', 'application/wasm') : url === LIBRARY ? counted(LIBRARY, 'application/zip') : load(what, how);
};

const text = e => String((e && e.message) || e);
const answer = (async () => {
  const [py, check, zones] = await Promise.all([
    loadPyodide({ indexURL: VENDOR, lockFileContents: { info: { abi_version: '2026_0', arch: 'wasm32', platform: 'emscripten', python: '3.14.2', version }, packages: {} } }),
    load(new URL('py-check.py', import.meta.url)).then(r => r.text()),
    load(new URL('../vendor/tzdata/zones.json', import.meta.url)).then(r => r.json())
  ]);
  for (const name of Object.keys(zones.zones)) {                       /* Pyodide has no time zones of its own, and a computer has these files in the same place */
    const file = '/usr/share/zoneinfo/' + name;
    py.FS.mkdirTree(file.slice(0, file.lastIndexOf('/')));
    py.FS.writeFile(file, Uint8Array.from(atob(zones.zones[name]), c => c.charCodeAt(0)));
  }
  py.runPython(check);
  postMessage({ ready: py.runPython('sys.version.split()[0]') });
  /* Everything is loaded now. The learner's code needs no network and no storage, so both go out of its reach:
     a guard against somebody talking a learner into pasting a trick, not a sandbox. */
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'caches', 'indexedDB'])
    Object.defineProperty(self, name, { value: undefined, configurable: true });
  return py.globals.get('answer');
})();
answer.catch(e => postMessage({ failed: text(e) }));

self.onmessage = async m => {
  const job = m.data;
  let run;
  try { run = await answer; } catch (e) { return; }
  const from = performance.now();
  try { postMessage({ id: job.id, out: JSON.parse(run(job.code, job.tests, !!job.script)), ms: Math.round(performance.now() - from) }); }
  catch (e) { postMessage({ id: job.id, broken: text(e) }); }          /* for example code that replaces json.dumps. The page starts a new engine. */
};
