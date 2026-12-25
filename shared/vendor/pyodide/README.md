# Pyodide 314.0.8

Python compiled to WebAssembly, so that a lesson can run your code inside your browser. Nothing is sent to a server.

- Source: the npm package `pyodide`, version 314.0.8. It holds CPython 3.14.2.
- Copied without a change: `pyodide.mjs`, `pyodide.asm.mjs`, `python_stdlib.zip`.
- `pyodide.asm.wasm.gz` is the package's `pyodide.asm.wasm`, packed with `gzip -9 -n`. The page unpacks it itself, so it works whatever headers the host sends.
- Package fingerprint (npm `dist.integrity`): `sha512-74Wq1kXOC+CCEzAfxuRAO701nAcCMLjf8NrwvWpu8S41dVMXwXmLQ05dYB+F4e46AdnGo0oq7YHSVUpHsoarLQ==`
- Licence: Pyodide is under the Mozilla Public License 2.0 (`LICENSE`). CPython is under the PSF licence (`LICENSE-python`).
- Size: 7.4 MB on disk. A browser downloads about 6.3 MB the first time you press Run, and keeps it in its cache.

| File | sha256 |
| --- | --- |
| pyodide.mjs | `1bb8cc14f9405aaa7cd4e00c12edd0a8539de9cc026618d6ee5a9663f367dc70` |
| pyodide.asm.mjs | `22514b8be6980e28a02c8b1d6387ce8dfe666fc4edf8d547cff5dce29ff4d972` |
| pyodide.asm.wasm.gz | `8abc9cb4f3d978a73676a7fd367b21659d10364e399f36b49eda267ffe852680` |
| pyodide.asm.wasm, unpacked | `e14d49ceca9b4a0e274ea918f3a898de2d3880b6e5573a6cfe1a2267ecc70329` |
| python_stdlib.zip | `2bd3394a145bfbbe5bbc9d9d6ab9136abbb986c6fef6c142b3a2962227aa5c28` |

To update: `npm pack pyodide@<version>`, compare the fingerprint with `npm view pyodide@<version> dist.integrity`, copy the three files, pack the wasm, update this table and `BYTES` in `shared/js/py-lab.js`, then run `node dev/python-rounds-test.js`.

The worker (`shared/js/py-worker.js`) gives Pyodide a short lock file of its own, so no `pyodide-lock.json` and no extra packages are here.
