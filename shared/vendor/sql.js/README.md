# sql.js 1.17.0

SQLite compiled to WebAssembly, so that a lesson can run your SQL inside your browser. Nothing is sent to a server.

- Source: the npm package `sql.js`, version 1.17.0, files `dist/sql-wasm.js` and `dist/sql-wasm.wasm`, copied without a change.
- Package fingerprint (npm `dist.integrity`): `sha512-HNdo5+2eSTEm7iLcfXUd2mjZX3Oe+5mJ0uDgIpirS7gSLHhZIw9kWDWxNcDVeFGEIBxJlkgo525g0CZJoH8GgA==`
- Licence: MIT, see `LICENSE`. SQLite itself is in the public domain.
- Size: 752 KB on disk, about 358 KB compressed. A page loads it only when you press Run.

To update: `npm pack sql.js@<version>`, compare the fingerprint with `npm view sql.js@<version> dist.integrity`, copy the two files, then run `node sales-report/verify/check_browser.js`.
