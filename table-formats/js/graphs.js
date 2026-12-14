/* Diagram specs for the table formats course. Plain data: nodes, edges, tags. shared/js/graph.js draws them.
   Numbers on a diagram come from the recording, so a picture cannot drift from the screens. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});
  var G = LAB.get;
  var IT = G.counts('ice_tour'), DT = G.counts('delta_tour'), HL = G.counts('ice_health');

  /* 1. The whole course: where a table format sits. Five columns, 164 wide, 45 apart. */
  S.map = {
    w: 1000, h: 330,
    label: 'Where a table format sits. An engine such as Spark, Trino or DuckDB asks a catalog where a table is. The catalog points to the table metadata, which lists the schema, the versions and the data files. The data files are Parquet files in a folder or a bucket. The engine reads and writes the data files itself.',
    nodes: [
      { id: 'eng', x: 0, y: 60, w: 164, h: 90, t: 'Engines', s: 'run the queries', c: 'src' },
      { id: 'cat', x: 209, y: 60, w: 164, h: 90, t: 'Catalog', s: 'where tables are', c: 'raw' },
      { id: 'met', x: 418, y: 60, w: 164, h: 90, t: 'Metadata', s: 'files and versions', c: 'stg' },
      { id: 'dat', x: 627, y: 60, w: 164, h: 90, t: 'Data files', s: 'Parquet, the rows', c: 'ing' },
      { id: 'sto', x: 836, y: 60, w: 164, h: 90, t: 'Storage', s: 'folder or bucket', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'eng', b: 'cat', d: 'M164 105 H209', n: 1, nb: true },
      { id: 'e2', a: 'cat', b: 'met', d: 'M373 105 H418', n: 2, nb: true },
      { id: 'e3', a: 'met', b: 'dat', d: 'M582 105 H627', n: 3, nb: true },
      { id: 'e4', a: 'dat', b: 'sto', d: 'M791 105 H836', n: 4, nb: true },
      { id: 'e5', a: 'eng', b: 'dat', d: 'M82 150 V215 H709 V150', n: 5, bx: 400, by: 215 }
    ],
    tags: [
      { id: 'tg_fmt', x: 418, y: 12, t: 'the table format', c: 'stg' },
      { id: 'tg_pq', x: 627, y: 12, t: 'the same Parquet under both', c: 'ing' },
      { id: 'tg_commit', x: 209, y: 270, t: 'a commit changes one pointer or adds one log file', c: 'raw' }
    ]
  };

  /* 2. A folder of Parquet files has no rules. */
  S.folder = {
    w: 1000, h: 400,
    label: 'A plain folder of Parquet files. A nightly job writes files into the folder while a dashboard reads them, so the dashboard can see half a day. A second job writes into the same folder and neither job sees the other. An analyst reads the folder after a column was renamed, and the read fails or adds up the wrong number.',
    nodes: [
      { id: 'jb1', x: 0, y: 40, w: 180, h: 90, t: 'Nightly job', s: 'writes the day', c: 'src' },
      { id: 'jb2', x: 0, y: 260, w: 180, h: 90, t: 'Second job', s: 'writes the same day', c: 'src' },
      { id: 'fol', x: 410, y: 155, w: 180, h: 90, t: 'Folder', s: 'day=2026-03-01/', c: 'stg' },
      { id: 'das', x: 820, y: 40, w: 180, h: 90, t: 'Dashboard', s: 'reads while it writes', c: 'mart' },
      { id: 'ana', x: 820, y: 260, w: 180, h: 90, t: 'Analyst', s: 'after a rename', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'jb1', b: 'fol', d: 'M180 85 C300 85 300 190 410 190', n: 1, bx: 295, by: 130 },
      { id: 'e2', a: 'jb2', b: 'fol', d: 'M180 305 C300 305 300 210 410 210', n: 2, bx: 295, by: 262 },
      { id: 'e3', a: 'fol', b: 'das', d: 'M590 190 C700 190 700 85 820 85', n: 3, bx: 705, by: 130 },
      { id: 'e4', a: 'fol', b: 'ana', d: 'M590 210 C700 210 700 305 820 305', n: 4, bx: 705, by: 262 }
    ],
    tags: [
      { id: 'tg_half', x: 820, y: 0, t: 'half a day', c: 'mart' },
      { id: 'tg_two', x: 0, y: 190, t: 'two writers, no check', c: 'src' },
      { id: 'tg_ren', x: 820, y: 364, t: 'a renamed column', c: 'mon' }
    ]
  };

  /* 3. Iceberg: a chain of pointers. */
  S.icechain = {
    w: 1000, h: 330,
    label: 'An Iceberg table is a chain of pointers. The catalog holds one pointer to the current metadata file. The metadata file lists the schema, the partition rules and every snapshot. Each snapshot points to one manifest list. A manifest list names manifests. A manifest lists data files with their sizes, row counts and smallest and largest values. A reader follows the chain from the left.',
    nodes: [
      { id: 'cat', x: 0, y: 60, w: 164, h: 90, t: 'Catalog', s: 'one pointer', c: 'src' },
      { id: 'met', x: 209, y: 60, w: 164, h: 90, t: 'Metadata', s: 'schema, history', c: 'raw' },
      { id: 'lst', x: 418, y: 60, w: 164, h: 90, t: 'Manifest list', s: 'one per snapshot', c: 'stg' },
      { id: 'man', x: 627, y: 60, w: 164, h: 90, t: 'Manifests', s: 'files with min, max', c: 'ing' },
      { id: 'dat', x: 836, y: 60, w: 164, h: 90, t: 'Data files', s: 'Parquet', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'cat', b: 'met', d: 'M164 105 H209', n: 1, nb: true },
      { id: 'e2', a: 'met', b: 'lst', d: 'M373 105 H418', n: 2, nb: true },
      { id: 'e3', a: 'lst', b: 'man', d: 'M582 105 H627', n: 3, nb: true },
      { id: 'e4', a: 'man', b: 'dat', d: 'M791 105 H836', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_swap', x: 0, y: 12, t: 'the only pointer that is replaced', c: 'src' },
      { id: 'tg_new', x: 209, y: 12, t: 'a new file for every commit', c: 'raw' },
      { id: 'tg_part', x: 418, y: 200, t: 'skip manifests by partition range', c: 'stg' },
      { id: 'tg_stats', x: 627, y: 270, t: 'skip files by min and max', c: 'ing' }
    ]
  };

  /* 4. Delta Lake: a log of commits. */
  S.deltalog = {
    w: 1000, h: 400,
    label: 'A Delta Lake table is a folder with a log. A writer first writes data files, then adds one numbered file to the log folder, and that file is the commit. A reader lists the log, starts from the latest checkpoint if there is one, replays the commits after it in order, and ends with the list of live data files.',
    nodes: [
      { id: 'wri', x: 0, y: 40, w: 164, h: 90, t: 'Writer', s: 'files first, then log', c: 'src' },
      { id: 'dat', x: 418, y: 40, w: 164, h: 90, t: 'Data files', s: 'Parquet', c: 'ing' },
      { id: 'log', x: 418, y: 215, w: 164, h: 90, t: 'Log', s: 'JSON per commit', c: 'raw' },
      { id: 'chk', x: 836, y: 215, w: 164, h: 90, t: 'Checkpoint', s: 'state as Parquet', c: 'stg' },
      { id: 'rea', x: 836, y: 40, w: 164, h: 90, t: 'Reader', s: 'replays the log', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'wri', b: 'dat', d: 'M164 85 H418', n: 1, bx: 291, by: 85 },
      { id: 'e2', a: 'wri', b: 'log', d: 'M82 130 V260 H418', n: 2, bx: 82, by: 215 },
      { id: 'e3', a: 'rea', b: 'chk', d: 'M918 130 V215', n: 3, bx: 918, by: 172 },
      { id: 'e4', a: 'rea', b: 'log', d: 'M870 130 V175 H520 V215', n: 4, bx: 700, by: 175 },
      { id: 'e5', a: 'rea', b: 'dat', d: 'M836 85 H582', n: 5, bx: 709, by: 85 }
    ],
    tags: [
      { id: 'tg_commit', x: 0, y: 325, t: 'the commit is the new log file', c: 'raw' },
      { id: 'tg_replay', x: 418, y: 325, t: 'replay: add and remove actions', c: 'raw' },
      { id: 'tg_cp', x: 836, y: 325, t: 'every few commits', c: 'stg' }
    ]
  };

  /* 5. A delete rewrites a file, and a commit swaps it in. */
  S.cow = {
    w: 1000, h: 330,
    label: 'Deleting one row from a table with copy on write. The old file holds 50 rows. The writer reads it, writes a new file with the other 49 rows, and commits: the old file is removed from the list and the new file is added in the same commit. A reader that started before the commit still reads the old file. A reader that starts after it reads the new file.',
    nodes: [
      { id: 'old', x: 0, y: 60, w: 164, h: 90, t: 'Old file', s: '50 rows', c: 'raw' },
      { id: 'wri', x: 209, y: 60, w: 164, h: 90, t: 'Writer', s: 'copies 49 rows', c: 'src' },
      { id: 'new', x: 418, y: 60, w: 164, h: 90, t: 'New file', s: '49 rows', c: 'ing' },
      { id: 'cmt', x: 627, y: 60, w: 164, h: 90, t: 'Commit', s: 'swap old for new', c: 'stg' },
      { id: 'rdr', x: 836, y: 60, w: 164, h: 90, t: 'Readers', s: 'old or new', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'old', b: 'wri', d: 'M164 105 H209', n: 1, nb: true },
      { id: 'e2', a: 'wri', b: 'new', d: 'M373 105 H418', n: 2, nb: true },
      { id: 'e3', a: 'new', b: 'cmt', d: 'M582 105 H627', n: 3, nb: true },
      { id: 'e4', a: 'cmt', b: 'rdr', d: 'M791 105 H836', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_disk', x: 0, y: 200, t: 'the old file stays on disk', c: 'raw' },
      { id: 'tg_one', x: 627, y: 12, t: 'one commit, two changes', c: 'stg' },
      { id: 'tg_old', x: 836, y: 200, t: 'a reader of the old version still works', c: 'mart' }
    ]
  };

  /* 6. A column is a number, not a name. */
  S.evolve = {
    w: 1000, h: 400,
    label: 'A schema change in an Iceberg table. A query asks for a column by name. The table schema maps the name to a column id. Old data files hold the values under the same id, even when the name in the schema has changed, so a rename needs no rewrite. A column that is dropped and added again gets a new id and does not pick up the old values.',
    nodes: [
      { id: 'qry', x: 0, y: 155, w: 180, h: 90, t: 'Query', s: 'amount_cents', c: 'src' },
      { id: 'sch', x: 390, y: 155, w: 220, h: 90, t: 'Table schema', s: 'id 6 is amount_cents', c: 'stg' },
      { id: 'old', x: 820, y: 40, w: 180, h: 90, t: 'Old files', s: 'column 6, old name', c: 'raw' },
      { id: 'new', x: 820, y: 270, w: 180, h: 90, t: 'New files', s: 'column 6, new name', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'qry', b: 'sch', d: 'M180 200 H390', n: 1, bx: 285, by: 200 },
      { id: 'e2', a: 'sch', b: 'old', d: 'M610 190 C710 190 710 85 820 85', n: 2, bx: 715, by: 130 },
      { id: 'e3', a: 'sch', b: 'new', d: 'M610 210 C710 210 710 315 820 315', n: 3, bx: 715, by: 270 }
    ],
    tags: [
      { id: 'tg_id', x: 390, y: 100, t: 'match by id, not by name', c: 'stg' },
      { id: 'tg_nor', x: 820, y: 0, t: 'no rewrite', c: 'raw' },
      { id: 'tg_drop', x: 0, y: 290, t: 'drop and add makes a new id', c: 'src' }
    ]
  };

  /* 7. The life of a table that gets many small writes. */
  S.health = {
    w: 1000, h: 330,
    label: 'The life of a table that gets many small writes. A stream of appends makes many small files. Compaction rewrites them into a few large files and commits. The old files stay on disk because old versions still list them. Expiring old versions or running vacuum removes the versions and then the files that no version lists.',
    nodes: [
      { id: 'stm', x: 0, y: 60, w: 164, h: 90, t: 'Small writes', s: '60 files of 5 rows', c: 'src' },
      { id: 'cmp', x: 209, y: 60, w: 164, h: 90, t: 'Compaction', s: '3 files of 100 rows', c: 'raw' },
      { id: 'old', x: 418, y: 60, w: 164, h: 90, t: 'Old versions', s: 'still list 60 files', c: 'stg' },
      { id: 'exp', x: 627, y: 60, w: 164, h: 90, t: 'Clean up', s: 'forget old versions', c: 'ing' },
      { id: 'dsk', x: 836, y: 60, w: 164, h: 90, t: 'Disk', s: '3 data files left', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'stm', b: 'cmp', d: 'M164 105 H209', n: 1, nb: true },
      { id: 'e2', a: 'cmp', b: 'old', d: 'M373 105 H418', n: 2, nb: true },
      { id: 'e3', a: 'old', b: 'exp', d: 'M582 105 H627', n: 3, nb: true },
      { id: 'e4', a: 'exp', b: 'dsk', d: 'M791 105 H836', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_slow', x: 0, y: 200, t: 'slow: a query opens too many files', c: 'src' },
      { id: 'tg_grow', x: 418, y: 12, t: 'disk grows until you clean up', c: 'stg' },
      { id: 'tg_gone', x: 627, y: 200, t: 'time travel ends here', c: 'ing' }
    ]
  };

  /* 8. Two writers, one table. */
  S.race = {
    w: 1000, h: 400,
    label: 'Two writers change one table. Both read version 2 and both prepare a change. The first one commits and the table moves to version 3. The second one tries to commit on top of version 2 and the table refuses, because the table is no longer at the version that the second writer read. The second writer reads the new version, checks whether its change touches the same files, and either commits again or fails.',
    nodes: [
      { id: 'wa', x: 0, y: 40, w: 180, h: 90, t: 'Writer A', s: 'read version 2', c: 'src' },
      { id: 'wb', x: 0, y: 270, w: 180, h: 90, t: 'Writer B', s: 'read version 2', c: 'src' },
      { id: 'chk', x: 410, y: 155, w: 180, h: 90, t: 'Commit check', s: 'still at version 2?', c: 'stg' },
      { id: 'tab', x: 820, y: 155, w: 180, h: 90, t: 'Table', s: 'version 3', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'wa', b: 'chk', d: 'M180 85 C300 85 300 190 410 190', n: 1, bx: 295, by: 130 },
      { id: 'e2', a: 'chk', b: 'tab', d: 'M590 200 H820', n: 2, bx: 705, by: 200 },
      { id: 'e3', a: 'wb', b: 'chk', d: 'M180 315 C300 315 300 210 410 210', n: 3, bx: 295, by: 270 },
      { id: 'e4', a: 'chk', b: 'wb', d: 'M450 245 V300 H180', n: 4, bx: 450, by: 300 }
    ],
    tags: [
      { id: 'tg_first', x: 0, y: 0, t: 'first to commit wins', c: 'src' },
      { id: 'tg_refuse', x: 410, y: 100, t: 'the second is refused', c: 'stg' },
      { id: 'tg_retry', x: 410, y: 350, t: 'reload, check overlap, retry or fail', c: 'mon' }
    ]
  };

  /* 9. Adopt files that are already there. */
  S.adopt = {
    w: 1000, h: 400,
    label: 'Adopting Parquet files that already sit in a folder. Delta Lake can convert the folder in place: it writes a log next to the files and leaves the files as they are. Iceberg can register the files in a new table: the table metadata lists the files where they are, and the files are not copied. In both cases a plain read of the folder still works.',
    nodes: [
      { id: 'pq', x: 0, y: 155, w: 180, h: 90, t: 'Parquet files', s: 'in a folder', c: 'raw' },
      { id: 'dl', x: 790, y: 40, w: 210, h: 90, t: 'Delta log', s: 'written in place', c: 'ing' },
      { id: 'ic', x: 790, y: 270, w: 210, h: 90, t: 'Iceberg metadata', s: 'lists them in place', c: 'stg' }
    ],
    edges: [
      { id: 'e1', a: 'pq', b: 'dl', d: 'M180 185 C400 185 600 85 790 85', n: 1, bx: 500, by: 120 },
      { id: 'e2', a: 'pq', b: 'ic', d: 'M180 215 C400 215 600 315 790 315', n: 2, bx: 500, by: 280 }
    ],
    tags: [
      { id: 'tg_conv', x: 400, y: 20, t: 'convert to Delta', c: 'ing' },
      { id: 'tg_add', x: 400, y: 345, t: 'add files to Iceberg', c: 'stg' },
      { id: 'tg_same', x: 0, y: 290, t: 'the bytes do not change', c: 'raw' }
    ]
  };
})();
