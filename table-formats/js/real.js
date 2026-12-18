window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "adopt": {
   "delete": {
    "error": "FileNotFoundError",
    "where": "lake/plain"
   },
   "delta": {
    "live": 3,
    "log_files": 1,
    "of": 3,
    "opens": 1,
    "operation": "CONVERT",
    "paths": "relative",
    "rows": 150,
    "same_bytes": true,
    "stats": true,
    "version": 0
   },
   "iceberg": {
    "added": 3,
    "mapping_entries": 6,
    "no_ids": true,
    "of": 3,
    "opens": 1,
    "operation": "append",
    "own_files": 0,
    "paths": "full",
    "rows": 150,
    "same_bytes": true,
    "snapshots": 1
   },
   "move": {
    "catalog_points": "lake/iceberg/warehouse/sales/orders",
    "delta_rows": 150,
    "edit_error": "FileNotFoundError",
    "edit_loads": true,
    "edit_where": "lake/iceberg",
    "iceberg_error": "FileNotFoundError: [Errno 2] Failed to open local file 'lake/iceberg/warehouse/sales/orders/metadata/00003-u1.metadata.json'."
   },
   "plain_bytes": 8564,
   "plain_files": 3,
   "stray": {
    "added_listed": 4,
    "added_rows": 200,
    "added_snapshots": 2,
    "delta_listed": 3,
    "delta_on_disk": 4,
    "delta_rows": 150,
    "iceberg_listed": 3,
    "iceberg_on_disk": 4,
    "iceberg_rows": 150
   }
  },
  "delta_evolve": {
   "bad_text": "DeltaError: Generic DeltaTable error: Arrow error: Cast error: Cannot cast string 'n/a' to value of Int64 type",
   "constraint": {
    "after_rows": 200,
    "after_version": 4,
    "version": 4,
    "violation": "DeltaError: Generic DeltaTable error: External error: Invalid data found: 1 rows failed validation check.",
    "writer_after": 3,
    "writer_before": 2
   },
   "enforce_after": {
    "rows": 150,
    "version": 2
   },
   "extra_column": "SchemaMismatchError: Cannot cast schema, number of fields does not match: 8 vs 7",
   "merge_schema": {
    "actions": "1 metaData, 1 add",
    "filled": 50,
    "nulls": 150,
    "old_files_live": true,
    "rows": 200,
    "version": 3
   },
   "repartition": {
    "actions": "1 metaData, 12 add, 4 remove",
    "files_after": 12,
    "files_before": 4,
    "old_rows": 200,
    "old_version": 4,
    "on_disk": 16,
    "partition": "store_id",
    "rows": 200,
    "version": 5
   },
   "start": {
    "reader": 1,
    "rows": 150,
    "version": 2,
    "writer": 2
   }
  },
  "delta_health": {
   "checkpoint": {
    "adds": 60,
    "disk": {
     "checkpoint files": 1,
     "data files": 60,
     "log files": 60
    },
    "kb": 43,
    "last_checkpoint": 59,
    "metadata": 1,
    "protocol": 1,
    "removes": 0,
    "version": 59
   },
   "compact": {
    "added": 3,
    "cp_adds": 3,
    "cp_kb": 23,
    "cp_removes": 60,
    "cp_version": 60,
    "disk": {
     "checkpoint files": 2,
     "data files": 63,
     "log files": 61
    },
    "live": 3,
    "opens": 1,
    "operation": "OPTIMIZE",
    "remove_data_change": "False",
    "removed": 60,
    "removes": 60,
    "rows": 300,
    "time_travel": 300,
    "time_travel_version": 59,
    "version": 60
   },
   "erase": {
    "after_error": "FileNotFoundError",
    "after_vacuum_rows": 0,
    "after_vacuum_table": 288,
    "before_vacuum_disk": {
     "checkpoint files": 2,
     "data files": 6,
     "log files": 64
    },
    "disk": {
     "checkpoint files": 2,
     "data files": 3,
     "log files": 66
    },
    "disk_files": 3,
    "disk_rows": 12,
    "files_added": 3,
    "files_removed": 3,
    "had": 12,
    "operation": "DELETE",
    "rows_after": 288,
    "rows_copied": 288,
    "rows_deleted": 12,
    "time_travel": 300,
    "time_travel_version": 62
   },
   "stream": {
    "bytes": 132194,
    "disk": {
     "checkpoint files": 0,
     "data files": 60,
     "log files": 60
    },
    "files": 60,
    "of": 60,
    "opens": 20,
    "rows": 300,
    "rows_per_file": 5,
    "versions": 60
   },
   "vacuum": {
    "commits": [
     "VACUUM START",
     "VACUUM END"
    ],
    "deleted": 60,
    "disk": {
     "checkpoint files": 2,
     "data files": 3,
     "log files": 63
    },
    "dry_run": 0,
    "dry_run_off": 60,
    "error": "DeltaError: Generic error: Invalid retention period, minimum retention for vacuum is configured to be greater than 168 hours, got 0 hours",
    "opens": 1,
    "retention": 168,
    "rows": 300,
    "time_travel_error": "FileNotFoundError",
    "time_travel_version": 59
   }
  },
  "delta_race": {
   "appends": {
    "loaded": 2,
    "log": "3 WRITE, 4 WRITE",
    "rows": 250,
    "version": 4
   },
   "delete_append": {
    "accepted": true
   },
   "deletes_other": {
    "accepted": true,
    "files": "5 in the current version, 2 removed by a commit, 0 listed by no commit",
    "rows": 248,
    "version": 6
   },
   "deletes_same": {
    "error": "CommitFailedError: Failed to commit transaction: Commit failed: a concurrent transactions added new data.",
    "files": "5 in the current version, 3 removed by a commit, 1 listed by no commit",
    "rows": 247,
    "version": 7
   },
   "reader": {
    "after": 251,
    "before": 251,
    "new": 271
   },
   "retry": {
    "log": "9 DELETE, 10 UPDATE, 11 UPDATE",
    "version": 11
   },
   "stale": {
    "after_reload": 16,
    "failed": 3,
    "left": 3,
    "log_version": 15,
    "object_version": 14,
    "tries": 3
   },
   "updates": {
    "error": "CommitFailedError: Failed to commit transaction: Commit failed: a concurrent transactions added new data.",
    "files": "6 in the current version, 5 removed by a commit, 2 listed by no commit"
   },
   "vacuum": {
    "files_before": "7 in the current version, 6 removed by a commit, 2 listed by no commit",
    "rows": 271,
    "would_delete": 6
   }
  },
  "delta_rows": {
   "delete": {
    "added_records": 49,
    "adds": 1,
    "copied": 49,
    "deleted": 1,
    "remove_keys": [
     "dataChange",
     "deletionTimestamp",
     "extendedFileMetadata",
     "partitionValues",
     "path",
     "size"
    ],
    "removes": 1,
    "rows": 149,
    "version": 3
   },
   "drop_day": {
    "adds": 0,
    "deleted": 50,
    "file_still_on_disk": true,
    "removes": 1,
    "rows": 99,
    "version": 7
   },
   "feed": {
    "change_files": 2,
    "changes": 17,
    "inserts": 10,
    "versions": 3
   },
   "incremental": {
    "files": 2,
    "rows": 100
   },
   "merge": {
    "inserted": 6,
    "operation": "MERGE",
    "order5_back": true,
    "rows": 155,
    "rows_in": 15,
    "updated": 9,
    "versions": 1
   },
   "restore": {
    "operation": "RESTORE",
    "order5": "gone",
    "rows": 149,
    "version": 6,
    "versions": 7
   },
   "time_travel": [
    50,
    100,
    150
   ],
   "update": {
    "copied": 40,
    "in_table": 9,
    "updated": 9,
    "version": 4
   }
  },
  "delta_tour": {
   "data_bytes": 8757,
   "data_files": 3,
   "delta_rs_files": 3,
   "delta_rs_version": 2,
   "folders": 3,
   "log_files": 3,
   "partition": "ordered_day",
   "reader_version": 1,
   "replay_files": 3,
   "replay_rows": 150,
   "tree_size": 6,
   "writer_version": 2
  },
  "ice_evolve": {
   "add": {
    "files": 3,
    "nulls": 150,
    "rows": 150,
    "schema": 1
   },
   "append": {
    "filled": 50,
    "new_file_name": "amount_cents",
    "nulls": 150,
    "rows": 200
   },
   "drop_add": {
    "filled": 0,
    "rows": 200
   },
   "layout": [
    {
     "example": "data/ordered_day=2026-03-01/00000-0-u1.parquet",
     "files": 4,
     "rows": 200,
     "spec": 0
    },
    {
     "example": "data/ordered_day=2026-03-05/store_bucket=0/00000-3-u2.parquet",
     "files": 8,
     "rows": 100,
     "spec": 1
    }
   ],
   "rename": {
    "old_file_name": "total_cents",
    "same_files": true,
    "schema_name": "amount_cents",
    "sum": 240000
   },
   "start_schema": 0
  },
  "ice_health": {
   "cleanup": {
    "disk": {
     "data files": 3,
     "manifest lists": 1,
     "manifests": 1,
     "metadata files": 63
    },
    "of": 3,
    "opens": 1,
    "orphans": 0,
    "rows": 300
   },
   "erase": {
    "after_cleanup_rows": 0,
    "after_cleanup_table": 288,
    "after_error": "ValueError",
    "disk": {
     "data files": 3,
     "manifest lists": 1,
     "manifests": 2,
     "metadata files": 65
    },
    "disk_files": 3,
    "disk_rows": 12,
    "files_added": 3,
    "files_deleted": 3,
    "had": 12,
    "operation": "overwrite",
    "records_added": 288,
    "records_deleted": 300,
    "rows_after": 288,
    "rows_customer": 0,
    "time_travel": 12
   },
   "expire": {
    "disk": {
     "data files": 63,
     "manifest lists": 62,
     "manifests": 62,
     "metadata files": 63
    },
    "error": "ValueError: Snapshot not found: s1",
    "left": 1,
    "of": 3,
    "opens": 1,
    "unlisted": 182,
    "unlisted_data": 60
   },
   "rewrite": {
    "disk": {
     "data files": 63,
     "manifest lists": 62,
     "manifests": 62,
     "metadata files": 62
    },
    "files": 3,
    "last_two": [
     "delete",
     "append"
    ],
    "opens": 1,
    "snapshots": 62,
    "time_travel": 300,
    "unlisted": 0
   },
   "stream": {
    "bytes": 161242,
    "disk": {
     "data files": 60,
     "manifest lists": 60,
     "manifests": 60,
     "metadata files": 61
    },
    "files": 60,
    "manifests": 60,
    "of": 60,
    "opens": 20,
    "rows": 300,
    "rows_per_file": 5,
    "snapshots": 60
   }
  },
  "ice_race": {
   "appends": {
    "last_two_files": "4 and 5",
    "message": "refused: Requirement failed: branch main has changed: expected id s1, found s2",
    "refused": 1,
    "retried": 1,
    "rows": 250,
    "snapshots": 5,
    "unlisted": "none"
   },
   "crash": {
    "left": "1 data file, 1 manifest, 1 manifest list",
    "message": "the writer was killed before the commit",
    "rows": 267,
    "unlisted_after": "2 data files, 1 manifest, 1 manifest list",
    "unlisted_before": "1 data file"
   },
   "deletes_other": {
    "accepted": true,
    "message": "refused: Requirement failed: branch main has changed: expected id s3, found s4",
    "rows": 248,
    "unlisted": "none"
   },
   "deletes_same": {
    "error": "ValidationException: Added data files were found matching the filter for snapshots set()!",
    "message": "refused: Requirement failed: branch main has changed: expected id s5, found s6",
    "rows": 247,
    "unlisted": "1 data file"
   },
   "reader": {
    "after": 247,
    "before": 247,
    "new": 267
   },
   "schema": {
    "catalog_schema_id": 1,
    "columns": "order_id, customer_id, store_id, ordered_at, status, total_cents, channel, region",
    "error": "CommitFailedException: Requirement failed: current schema id has changed: expected 0, found 1",
    "object_schema_id": 0,
    "same_object_failed": 3
   }
  },
  "ice_rows": {
   "delete": {
    "files_added": 1,
    "files_deleted": 1,
    "manifests": 4,
    "operation": "overwrite",
    "records_added": 49,
    "records_deleted": 50,
    "rows": 149
   },
   "drop_day": {
    "files_added": 0,
    "files_deleted": 1,
    "operation": "delete",
    "records_added": 0,
    "records_deleted": 50,
    "rows": 99
   },
   "incremental": 100,
   "rollback": {
    "order5": "gone",
    "rows": 149,
    "snapshots": 7
   },
   "tag": {
    "rows": 149,
    "sequence": 4
   },
   "time_travel": [
    50,
    100,
    150
   ],
   "upsert": {
    "commits": 1,
    "inserted": 6,
    "operations": [
     "overwrite",
     "append",
     "append"
    ],
    "order5_back": true,
    "rows": 155,
    "rows_in": 15,
    "snapshots": 3,
    "updated": 9
   }
  },
  "ice_tour": {
   "columns": 6,
   "current": "s3",
   "data_bytes": 9436,
   "data_files": 3,
   "entry": {
    "bytes": 3152,
    "file": "data/ordered_day=2026-03-03/00000-0-u5.parquet",
    "records": 50,
    "status": 1
   },
   "format_version": 2,
   "list_names": 3,
   "manifest_lists": 3,
   "manifests": 3,
   "metadata_files": 4,
   "pointer": "metadata/00003-u1.metadata.json",
   "previous": "metadata/00002-u2.metadata.json",
   "sequence": 3,
   "tree_size": 13
  },
  "plain": {
   "beside_after": 50,
   "beside_between": 100,
   "half": [
    50,
    100,
    150
   ],
   "half_done": 150,
   "in_place_after": 50,
   "in_place_error": "Invalid Input Error: No magic bytes found at end of file 'lake/orders_plain/day=2026-03-01/part-0.parquet'",
   "per_day": 50,
   "rename_error": "Invalid Input Error: Failed to read file \"lake/orders_plain/day=2026-03-04/part-0.parquet\": schema mismatch in glob: column \"total_cents\" was read from the original file \"lake/orders_plain/day=2026-03-01/part-1.parquet\", but could not be found in file \"lake/orders_plain/day=2026-03-04/part-0.parquet\".",
   "rename_real": 320000,
   "rename_sum": 240000,
   "writers_each": 25,
   "writers_rows": 25
  },
  "replay": {
   "checkpoint": 5,
   "checkpoint_adds": 4,
   "compared": 10,
   "differences": 0,
   "json_still_there": true,
   "operations": "0 WRITE, 1 WRITE, 2 WRITE, 3 DELETE, 4 UPDATE, 5 MERGE, 6 WRITE, 7 WRITE, 8 OPTIMIZE, 9 DELETE",
   "versions": 10
  },
  "shop": {
   "columns": [
    "order_id",
    "customer_id",
    "store_id",
    "ordered_at",
    "status",
    "total_cents"
   ],
   "customers": 25,
   "days": 7,
   "first_day": "2026-03-01",
   "orders": 350,
   "per_day": 50,
   "stores": 12
  }
 },
 "files": {
  "adopt.py": "\"\"\"Adopting Parquet files that are already there, and moving a table.\n\nDelta converts a folder in place: one commit lists the files that are in the folder. Iceberg registers the files in a table that lives somewhere else.\nNeither of them rewrites a data file. A plain job that keeps writing into the old folder adds files that the converted table does not list, and that the Iceberg table\nhas to be told about. Somebody deletes the plain folder, and the Iceberg table loses its data. At the end, both tables move to a new folder, and only one of them still works.\n\"\"\"\nimport hashlib\nimport json\nimport pathlib\nimport shutil\n\nimport pyarrow as pa\nimport pyarrow.parquet as pq\nfrom deltalake import DeltaTable, Field, Schema, convert_to_deltalake\nfrom pyiceberg.catalog.sql import SqlCatalog\nfrom pyiceberg.expressions import EqualTo\n\nimport lakes\nimport shop\n\nHERE = pathlib.Path.cwd().resolve()\nshutil.rmtree('lake', ignore_errors=True)\nPLAIN = pathlib.Path('lake/plain')\nfor day in (1, 2, 3):\n    folder = PLAIN / ('day=2026-03-%02d' % day)\n    folder.mkdir(parents=True)\n    pq.write_table(shop.orders(day), folder / 'part-0.parquet')\n\n\ndef fingerprint(root):\n    \"\"\"The Parquet files below a folder with their size and a hash of their bytes. The log of a Delta table is left out.\"\"\"\n    return {str(p.relative_to(root)): (p.stat().st_size, hashlib.sha1(p.read_bytes()).hexdigest()) for p in sorted(pathlib.Path(root).rglob('*.parquet')) if '_delta_log' not in p.parts}\n\n\ndef rel(uri):\n    return uri.replace('file://', '').replace(str(HERE) + '/', '')\n\n\nbefore = fingerprint(PLAIN)\nprint('plain: %d files, %d bytes | no log, no metadata' % (len(before), sum(v[0] for v in before.values())))\n\n# 1. Delta: convert the folder in place. The folder gets a log, and the files stay as they are.\nshutil.copytree(PLAIN, 'lake/as_delta')\nconvert_to_deltalake('lake/as_delta', partition_by=Schema([Field('day', 'string')]), partition_strategy='hive')\nd = DeltaTable('lake/as_delta')\noperation = json.loads(next(pathlib.Path('lake/as_delta/_delta_log').glob('*.json')).read_text().splitlines()[0])['commitInfo']['operation']\nprint('delta: version %d | operation %s | %d live files | %d rows' % (d.version(), operation, len(d.file_uris()), d.to_pyarrow_dataset().to_table().num_rows))\nprint('delta: the Parquet files are %s' % ('byte for byte the same as before' if fingerprint('lake/as_delta') == before else 'changed'))\nprint('delta: the log has %d file' % len(list(pathlib.Path('lake/as_delta/_delta_log').glob('*.json'))))\nadded = [json.loads(l)['add']['path'] for l in next(pathlib.Path('lake/as_delta/_delta_log').glob('*.json')).read_text().splitlines() if 'add' in json.loads(l)]\nprint('delta: the add actions list %s paths' % ('relative' if not any(p.startswith(('/', 'file:')) for p in added) else 'full'))\nstats = pa.table(d.get_add_actions(flatten=True))\nprint('delta: the add actions hold %s' % ('statistics from the footers' if 'min.order_id' in stats.column_names else 'no statistics'))\nprint('delta: order_id = 75 opens %d of %d files' % (len(d.file_uris(file_pruning_predicate='order_id = 75')), len(d.file_uris())))\n\n# 2. Iceberg: register the same files in an empty table. The table keeps its own folder, and the files stay where they are.\ncatalog, table = lakes.iceberg_orders(days=())\ntable.add_files([str((PLAIN / ('day=2026-03-%02d' % day) / 'part-0.parquet').resolve()) for day in (1, 2, 3)])\ntable = catalog.load_table('sales.orders')\ns = table.current_snapshot()\nprint('iceberg: %d snapshot | operation %s | added data files %s | %d rows' % (len(table.snapshots()), s.summary.operation.value, s.summary.additional_properties['added-data-files'], len(table.scan().to_arrow())))\nprint('iceberg: the table folder holds %d data files of its own' % len([p for p in pathlib.Path(table.location().replace('file://', '')).rglob('*.parquet')]))\nprint('iceberg: the plain files are %s' % ('byte for byte the same as before' if fingerprint(PLAIN) == before else 'changed'))\nfor f in sorted(table.inspect.files().to_pylist(), key=lambda f: f['file_path']):\n    print('iceberg: the manifest lists %s | %d records' % (rel(f['file_path']), f['record_count']))\nprint('iceberg: the manifest lists %s paths' % ('full' if all(f['file_path'].startswith(('/', 'file:')) for f in table.inspect.files().to_pylist()) else 'relative'))\nprint('iceberg: order_id = 75 opens %d of %d files' % (len(list(table.scan(row_filter=EqualTo('order_id', 75)).plan_files())), len(table.inspect.files())))\nids = [f.metadata for f in pq.read_schema(PLAIN / 'day=2026-03-01/part-0.parquet')]\nprint('iceberg: the plain files hold %s | the table added a name mapping with %d entries' % ('no column ids' if all(m is None for m in ids) else 'column ids', len(json.loads(table.properties.get('schema.name-mapping.default', '[]')))))\n\n# 3. A plain job keeps writing. Day 4 lands in the folder that was converted, and in the plain folder that the Iceberg table points to.\nday4 = shop.orders(4)\nfor folder in ('lake/as_delta', str(PLAIN)):\n    (pathlib.Path(folder) / 'day=2026-03-04').mkdir()\n    pq.write_table(day4, pathlib.Path(folder) / 'day=2026-03-04' / 'part-0.parquet')\nd = DeltaTable('lake/as_delta')\nprint('stray: the converted folder holds %d Parquet files and the log lists %d | the Delta table reads %d rows' % (len(list(pathlib.Path('lake/as_delta').rglob('*.parquet'))), len(d.file_uris()), d.to_pyarrow_dataset().to_table().num_rows))\nprint('stray: the plain folder holds %d Parquet files and the Iceberg table lists %d | the Iceberg table reads %d rows' % (len(list(PLAIN.rglob('*.parquet'))), len(table.inspect.files()), len(table.scan().to_arrow())))\ntable.add_files([str((PLAIN / 'day=2026-03-04' / 'part-0.parquet').resolve())])\ntable = catalog.load_table('sales.orders')\nprint('stray: add_files for the new file | %d snapshots | the table lists %d files | %d rows' % (len(table.snapshots()), len(table.inspect.files()), len(table.scan().to_arrow())))\n\n# 4. Somebody deletes the plain folder, because it looks like an old copy. The Iceberg table lists the files in it.\nshutil.rmtree(PLAIN)\ntry:\n    print('delete: the Iceberg table still reads %d rows' % len(catalog.load_table('sales.orders').scan().to_arrow()))\nexcept Exception as error:\n    print('delete: the Iceberg table does not read | %s: a data file in %s is gone' % (type(error).__name__, rel(str(error).split(\"'\")[1]).split('/day=')[0]))\n\n# 5. Move both tables to a new folder. The Delta table lists its files relative to its folder. The Iceberg metadata lists absolute locations.\ncatalog, table = lakes.iceberg_orders()\nd = lakes.delta_orders()\nshutil.move('lake/delta', 'lake/moved_delta')\nshutil.move('lake/iceberg', 'lake/moved_iceberg')\nmoved = DeltaTable('lake/moved_delta/orders')\nprint('move: the Delta table reads %d rows from its new folder' % moved.to_pyarrow_dataset().to_table().num_rows)\nnew_catalog = SqlCatalog('brewline', uri='sqlite:///%s/lake/moved_iceberg/catalog.db' % HERE, warehouse='file://%s/lake/moved_iceberg/warehouse' % HERE)\ntry:\n    new_table = new_catalog.load_table('sales.orders')\n    print('move: the Iceberg table loaded and reads %d rows' % len(new_table.scan().to_arrow()))\nexcept Exception as error:\n    print('move: the Iceberg table does not load | %s: %s' % (type(error).__name__, rel(str(error).split('\\n')[0]).split(' Detail')[0]))\nrow = new_catalog.engine.connect().exec_driver_sql('select metadata_location from iceberg_tables').fetchone()\nprint('move: the catalog still points to %s' % rel(row[0]).split('/metadata/')[0])\n\n# 6. Edit the catalog row so that it names the new folder. The metadata file loads from there, and every path inside it is still the old one.\nconnection = new_catalog.engine.connect()\nconnection.exec_driver_sql('update iceberg_tables set metadata_location = replace(metadata_location, ?, ?)', ('%s/lake/iceberg/' % HERE, '%s/lake/moved_iceberg/' % HERE))\nconnection.commit()\nedited = new_catalog.load_table('sales.orders')\nprint('edit: the catalog row now names the new folder | the table loads')\ntry:\n    print('edit: the table reads %d rows' % len(edited.scan().to_arrow()))\nexcept Exception as error:\n    print('edit: the read fails | %s: a file in %s is gone' % (type(error).__name__, rel(str(error).split(\"'\")[1]).split('/warehouse')[0]))\n",
  "delta_evolve.py": "\"\"\"Changing the table itself in Delta: a write that does not fit is refused, a write that brings a new column can extend the schema,\na constraint refuses bad rows, and a new partitioning means a rewrite.\n\nStarts from the table of delta_tour.py (three days, 150 orders).\n\"\"\"\nimport json\nimport pathlib\n\nimport pyarrow as pa\nfrom deltalake import DeltaTable, write_deltalake\n\nimport lakes\nimport shop\n\nPATH = 'lake/delta/orders'\nROOT = pathlib.Path(PATH)\ntable = lakes.delta_orders(path=PATH)\n\n\ndef rows(t):\n    return t.to_pyarrow_dataset().to_table().num_rows\n\n\ndef columns(t):\n    return ', '.join(f.name for f in t.schema().fields)\n\n\ndef commit(version):\n    actions = [json.loads(line) for line in (ROOT / '_delta_log' / ('%020d.json' % version)).read_text().splitlines()]\n    return actions\n\n\ndef kinds(version):\n    actions = commit(version)\n    return ', '.join('%d %s' % (len([a for a in actions if k in a]), k) for k in ('metaData', 'protocol', 'add', 'remove') if [a for a in actions if k in a])\n\n\ndef line(error):\n    return '%s: %s' % (type(error).__name__, str(error).strip().split('\\n')[0][:150])\n\n\ndef protocol(t):\n    p = t.protocol()\n    return 'reader %d, writer %d' % (p.min_reader_version, p.min_writer_version)\n\n\nprint('start: version %d | %d rows | columns %s | protocol %s' % (table.version(), rows(table), columns(table), protocol(table)))\n\n# 1. A write with a column that the table does not have is refused. So is a column of the wrong type.\nday4 = shop.with_day(shop.orders(4))\nwith_channel = day4.append_column('channel', pa.array(['app' if i % 2 else 'counter' for i in range(day4.num_rows)], pa.string()))\ntry:\n    write_deltalake(PATH, with_channel, partition_by=['ordered_day'], mode='append')\nexcept Exception as error:\n    print('enforce: an extra column | %s' % line(error))\nwrong_type = day4.set_column(day4.schema.get_field_index('total_cents'), 'total_cents', pa.array(['n/a'] * day4.num_rows, pa.string()))\ntry:\n    write_deltalake(PATH, wrong_type, partition_by=['ordered_day'], mode='append')\nexcept Exception as error:\n    print('enforce: total_cents as text that is no number | %s' % line(error))\ntable = DeltaTable(PATH)\nprint('enforce: the table is still at version %d with %d rows' % (table.version(), rows(table)))\n\n# 2. The same write with schema_mode merge changes the schema in the same commit that adds the data.\nwrite_deltalake(PATH, with_channel, partition_by=['ordered_day'], mode='append', schema_mode='merge')\ntable = DeltaTable(PATH)\nchannel = pa.table(table.to_pyarrow_dataset().to_table()).column('channel')\nprint('merge schema: version %d | actions %s' % (table.version(), kinds(table.version())))\nprint('merge schema: columns %s' % columns(table))\nprint('merge schema: %d rows | channel is null in %d and filled in %d' % (rows(table), channel.null_count, len(channel) - channel.null_count))\nold = [a['add']['path'] for v in (0, 1, 2) for a in commit(v) if 'add' in a]\nlive = set(u.split(PATH + '/')[-1] for u in table.file_uris())\nprint('merge schema: the %d files of versions 0 to 2 are %s' % (len(old), 'all still live and untouched' if set(old) <= live else 'not all live'))\n\n# 3. A constraint is checked on every write, from now on.\nbefore = protocol(table)\ntable.alter.add_constraint({'positive_total': 'total_cents > 0'})\ntable = DeltaTable(PATH)\nprint('constraint: version %d | protocol %s before and %s after' % (table.version(), before, protocol(table)))\nbad = shop.with_day(shop.orders(5, count=3)).append_column('channel', pa.array(['app'] * 3, pa.string()))\nbad = bad.set_column(bad.schema.get_field_index('total_cents'), 'total_cents', pa.array([500, 0, 700], pa.int64()))\ntry:\n    write_deltalake(PATH, bad, partition_by=['ordered_day'], mode='append')\nexcept Exception as error:\n    print('constraint: a batch with one total of 0 | %s' % line(error))\ntable = DeltaTable(PATH)\nprint('constraint: the table is still at version %d with %d rows' % (table.version(), rows(table)))\n\n# 4. A new partitioning is a new table. Every file is written again, and the old files are only removed from the log.\nfiles_before = len(table.file_uris())\nwrite_deltalake(PATH, pa.table(table.to_pyarrow_dataset().to_table()), partition_by=['store_id'], mode='overwrite', schema_mode='overwrite')\ntable = DeltaTable(PATH)\nactions = commit(table.version())\nprint('repartition: version %d | partitioned by %s | %s' % (table.version(), ', '.join(table.metadata().partition_columns), kinds(table.version())))\nprint('repartition: %d files before and %d files after | the table has %d rows' % (files_before, len(table.file_uris()), rows(table)))\nprint('repartition: version %d still reads %d rows, because its files were not deleted | %d data files are on disk' % (table.version() - 1, rows(DeltaTable(PATH, version=table.version() - 1)), len(list(ROOT.rglob('*.parquet')))))\n",
  "delta_health.py": "\"\"\"Keeping a Delta table healthy: a stream of tiny appends, a checkpoint, a compaction, vacuum, and the erasure of one customer.\n\nStarts from an empty orders table. One write creates it, the stream does the rest.\n\"\"\"\nimport json\nimport pathlib\n\nimport duckdb\nimport pyarrow as pa\nimport pyarrow.parquet as pq\nfrom deltalake import DeltaTable, write_deltalake\n\nimport lakes\nimport shop\n\nPATH = 'lake/delta/orders'\nROOT = pathlib.Path(PATH)\nLOG = ROOT / '_delta_log'\n\n\ndef data_files():\n    return sorted((p for p in ROOT.rglob('*.parquet') if '_delta_log' not in p.parts), key=str)\n\n\ndef rows(t, **kw):\n    return t.to_pyarrow_dataset().to_table(**kw).num_rows\n\n\ndef say_disk(label):\n    print('%s: on disk %d data files, %d log files, %d checkpoint files' % (label, len(data_files()), len(list(LOG.glob('*.json'))), len(list(LOG.glob('*.checkpoint.parquet')))))\n\n\ndef day_filter(day):\n    return \"ordered_day = '2026-03-%02d'\" % day\n\n\ndef checkpoint_actions(version):\n    \"\"\"What the checkpoint file of one version holds: the number of actions of each kind, and the size of the file in KB.\"\"\"\n    path = LOG / ('%020d.checkpoint.parquet' % version)\n    cp = pq.read_table(path)\n    actions = {name: len([v for v in cp.column(name).to_pylist() if v is not None]) for name in ('add', 'remove', 'metaData', 'protocol') if name in cp.column_names}\n    return actions, round(path.stat().st_size / 1000)\n\n\ndef customer_rows_on_disk(customer):\n    \"\"\"The rows of one customer that a plain read of the Parquet files in the table folder finds, and the number of files that hold them. No log, no version.\"\"\"\n    con = duckdb.connect()\n    return con.execute(\"select count(*), count(distinct filename) from read_parquet('%s/ordered_day=*/*.parquet', filename = true) where customer_id = %d\" % (ROOT.resolve(), customer)).fetchone()\n\n\n# 1. A stream writes five orders every time. 60 batches, 20 for each day.\nfor k in range(60):\n    write_deltalake(PATH, shop.with_day(shop.orders(1 + k // 20, first=5 * k + 1, count=5)), partition_by=['ordered_day'], mode='append')\ntable = DeltaTable(PATH)\nsizes = [p.stat().st_size for p in data_files()]\nprint('stream: 60 appends | %d data files | %d versions | %d rows' % (len(table.file_uris()), table.version() + 1, rows(table)))\nprint('stream: a data file holds 5 rows | together the files hold %d bytes' % sum(sizes))\nprint('stream: a query for the orders of one day opens %d of %d files' % (len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))\nsay_disk('stream')\n\n# 2. A checkpoint writes the live files of version 59 into one Parquet file. A reader starts there and reads only the commits after it.\ntable.create_checkpoint()\nactions, kb = checkpoint_actions(table.version())\nprint('checkpoint: version %d | %s | the file is about %d KB' % (table.version(), ', '.join('%d %s' % (n, k) for k, n in actions.items()), kb))\nprint('checkpoint: _last_checkpoint says %s' % json.loads((LOG / '_last_checkpoint').read_text())['version'])\nsay_disk('checkpoint')\n\n# 3. Join the small files. The old files are removed from the log. They stay on disk.\nresult = table.optimize.compact()\ntable = DeltaTable(PATH)\ninfo = json.loads((LOG / ('%020d.json' % table.version())).read_text().splitlines()[0])['commitInfo']\nprint('compact: version %d | %s | %d files removed, %d added | the table has %d data files in the log and %d rows' % (\n    table.version(), info['operation'], result['numFilesRemoved'], result['numFilesAdded'], len(table.file_uris()), rows(table)))\nremoves = [json.loads(line)['remove'] for line in (LOG / ('%020d.json' % table.version())).read_text().splitlines() if '\"remove\"' in line]\nprint('compact: dataChange is %s in all %d remove actions, so a streaming reader does not see the compaction as new data' % (sorted({r['dataChange'] for r in removes}), len(removes)))\nprint('compact: a query for one day opens %d of %d files' % (len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))\nprint('compact: time travel to version %d still reads %d rows' % (table.version() - 1, rows(DeltaTable(PATH, version=table.version() - 1))))\ntable.create_checkpoint()\nactions, kb = checkpoint_actions(table.version())\nprint('compact: a second checkpoint at version %d | %s | the file is about %d KB' % (table.version(), ', '.join('%d %s' % (n, k) for k, n in actions.items()), kb))\nsay_disk('compact')\ncompact_version = table.version()\n\n# 4. Vacuum deletes the files that the log no longer lists. It does not delete anything that is younger than the retention time, 168 hours by default.\nprint('vacuum: a dry run lists %d files | the retention time is 168 hours' % len(table.vacuum(dry_run=True)))\ntry:\n    table.vacuum(retention_hours=0, dry_run=True)\nexcept Exception as error:\n    print('vacuum: retention of 0 hours | %s: %s' % (type(error).__name__, str(error).strip().split('\\n')[0][:140]))\nprint('vacuum: with the check switched off, a dry run lists %d files' % len(table.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=True)))\ndeleted = table.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)\ntable = DeltaTable(PATH)\nops = [json.loads((LOG / ('%020d.json' % v)).read_text().splitlines()[0])['commitInfo']['operation'] for v in (table.version() - 1, table.version())]\nprint('vacuum: %d files deleted | the log got the commits %s' % (len(deleted), ' and '.join(ops)))\nsay_disk('vacuum')\nprint('vacuum: the table reads %d rows | a query for one day opens %d of %d files' % (rows(table), len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))\ntry:\n    rows(DeltaTable(PATH, version=compact_version - 1))\n    print('vacuum: time travel to version %d still works' % (compact_version - 1))\nexcept Exception as error:\n    print('vacuum: time travel to version %d fails | %s' % (compact_version - 1, type(error).__name__))\n\n# 5. A customer asks to be forgotten. Customer 7 has orders on every day.\nbefore = table.version()\ncount_before = customer_rows_on_disk(7)[0]\ntable.delete('customer_id = 7')\ntable = DeltaTable(PATH)\ninfo = json.loads((LOG / ('%020d.json' % table.version())).read_text().splitlines()[0])['commitInfo']\nm = info['operationMetrics']\nprint('erase: customer 7 had %d orders | %s | files removed %s, added %s | rows deleted %s, copied %s' % (count_before, info['operation'], m['num_removed_files'], m['num_added_files'], m['num_deleted_rows'], m['num_copied_rows']))\nprint('erase: the table reads %d rows' % rows(table))\nprint('erase: time travel to version %d reads %d rows' % (before, rows(DeltaTable(PATH, version=before))))\nfound, n = customer_rows_on_disk(7)\nprint('erase: a plain read of the Parquet files finds %d orders of customer 7 in %d files' % (found, n))\n\n# 6. The delete is not the end. Vacuum deletes the old files, and with them the way back.\nsay_disk('erase before vacuum')\ntable.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)\ntable = DeltaTable(PATH)\nfound, n = customer_rows_on_disk(7)\nprint('erase: after vacuum a plain read of the files finds %d orders of customer 7 | the table reads %d rows' % (found, rows(table)))\ntry:\n    rows(DeltaTable(PATH, version=before))\n    print('erase: time travel to version %d still works' % before)\nexcept Exception as error:\n    print('erase: time travel to version %d fails | %s' % (before, type(error).__name__))\nsay_disk('erase')\n",
  "delta_race.py": "\"\"\"Two writers on one Delta table: appends, deletes of different files and of the same file, an update, a delete that races with an append, a reader that holds an old version,\nthe files that a refused commit leaves behind, and a writer that tries again on a stale table object.\n\nStarts from the table of delta_tour.py (three days, 150 orders). Each writer is a DeltaTable object that was loaded at the same moment.\nThe log is the only place where the writers meet: the commit file with the next number is written by one of them.\n\"\"\"\nimport json\nimport pathlib\n\nimport pyarrow as pa\nfrom deltalake import DeltaTable, write_deltalake\n\nimport lakes\nimport shop\n\nPATH = 'lake/delta/orders'\nROOT = pathlib.Path(PATH)\nLOG = ROOT / '_delta_log'\ntable = lakes.delta_orders(path=PATH)\n\n\ndef load():\n    return DeltaTable(PATH)\n\n\ndef rows(t):\n    return t.to_pyarrow_dataset().to_table().num_rows\n\n\ndef ids(t):\n    return set(t.to_pyarrow_dataset().to_table().column('order_id').to_pylist())\n\n\ndef operation(version):\n    return json.loads((LOG / ('%020d.json' % version)).read_text().splitlines()[0])['commitInfo']['operation']\n\n\ndef first_line(error):\n    return '%s: %s' % (type(error).__name__, str(error).strip().split('\\n')[0][:170])\n\n\ndef data_files():\n    return sorted(str(p.relative_to(ROOT)) for p in ROOT.rglob('*.parquet') if '_delta_log' not in p.parts)\n\n\ndef accounting():\n    \"\"\"The data files on disk, sorted into the files of the current version, the files that an earlier commit added and a later commit removed, and the files that no commit ever listed.\"\"\"\n    ever = set()\n    for f in LOG.glob('*.json'):\n        for line in f.read_text().splitlines():\n            action = json.loads(line)\n            if 'add' in action:\n                ever.add(action['add']['path'])\n    live = {u.split(PATH + '/')[-1] for u in load().file_uris()}\n    on_disk = set(data_files())\n    return len(live), len((ever - live) & on_disk), len(on_disk - ever)\n\n\ndef say_files(label):\n    live, removed, never = accounting()\n    print('%s: data files on disk | %d in the current version, %d removed by a commit, %d listed by no commit' % (label, live, removed, never))\n\n\n# 1. Two appends. Both writers loaded the table at version 2, and the first one commits first.\na, b = load(), load()\nloaded = a.version()\nwrite_deltalake(a, shop.with_day(shop.orders(4)), partition_by=['ordered_day'], mode='append')\nwrite_deltalake(b, shop.with_day(shop.orders(5)), partition_by=['ordered_day'], mode='append')\nafter = load()\nprint('appends: both writers loaded version %d and appended 50 orders | the table is at version %d and has %d rows' % (loaded, after.version(), rows(after)))\nprint('appends: the log has the commits %s' % ', '.join('%d %s' % (v, operation(v)) for v in (3, 4)))\n\n# 2. Two deletes. The writers want to remove different orders. First the orders are in different files, then in the same file.\nfor label, mine, theirs in [('different files', 5, 75), ('the same file', 6, 7)]:\n    a, b = load(), load()\n    a.delete('order_id = %d' % mine)\n    try:\n        b.delete('order_id = %d' % theirs)\n        outcome = 'the second delete was accepted'\n    except Exception as error:\n        outcome = 'the second delete failed | %s' % first_line(error)\n    after = load()\n    print('deletes in %s: orders %d and %d | %s' % (label, mine, theirs, outcome))\n    print('deletes in %s: order %d is %s and order %d is %s | the table has %d rows at version %d' % (\n        label, mine, 'gone' if mine not in ids(after) else 'still there', theirs, 'gone' if theirs not in ids(after) else 'still there', rows(after), after.version()))\n    say_files('deletes in %s' % label)\n\n# 3. A delete that races with an append to the same day.\na, b = load(), load()\nwrite_deltalake(a, shop.with_day(shop.orders(1, first=900, count=5)), partition_by=['ordered_day'], mode='append')\ntry:\n    b.delete('order_id = 9')\n    print('delete and append: the delete was accepted')\nexcept Exception as error:\n    print('delete and append: the delete failed | %s' % first_line(error))\n\n# 4. Two updates of different orders in the same file.\na, b = load(), load()\na.update(updates={'status': \"'SHIPPED'\"}, predicate='order_id = 12')\ntry:\n    b.update(updates={'status': \"'REFUNDED'\"}, predicate='order_id = 13')\n    print('updates: the second update was accepted')\nexcept Exception as error:\n    print('updates: the second update failed | %s' % first_line(error))\nsay_files('updates')\n\n# 5. The writer that failed starts again from the current version, and this time it commits.\nb = load()\nb.update(updates={'status': \"'REFUNDED'\"}, predicate='order_id = 13')\nafter = load()\nprint('retry: after a reload the update works | version %d | %s' % (after.version(), ', '.join('%d %s' % (v, operation(v)) for v in range(after.version() - 2, after.version() + 1))))\n\n# 6. A reader that holds the table while a writer commits sees one version, never half of a commit.\nreader = load()\nbefore = rows(reader)\nwriter = load()\nwrite_deltalake(writer, shop.with_day(shop.orders(6, count=20)), partition_by=['ordered_day'], mode='append')\nprint('reader: it read %d rows before the commit and %d rows after it | a new reader reads %d rows' % (before, rows(reader), rows(load())))\n\n# 7. A refused commit leaves its files behind, as a writer that was killed would. Does vacuum delete them, as it deletes the files that a commit removed?\nafter = load()\nwould = after.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=True)\nsay_files('vacuum')\nprint('vacuum: a vacuum with a retention time of 0 hours would delete %d files' % len(would))\nafter.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)\nafter = load()\nsay_files('vacuum')\nprint('vacuum: the table still reads %d rows' % rows(after))\n\n# 8. A refused writer that tries again on the same table object. Nothing has changed for that object, so every try meets the same conflict, and every try writes its files again.\na, b = load(), load()\na.update(updates={'status': \"'SHIPPED'\"}, predicate='order_id = 14')\nnever_before = accounting()[2]\ntries = []\nfor attempt in range(3):\n    try:\n        b.update(updates={'status': \"'REFUNDED'\"}, predicate='order_id = 15')\n        tries.append('accepted')\n    except Exception as error:\n        tries.append(first_line(error))\nprint('stale handle: %d tries on the same table object | %d failed with the same message | it is at version %d, the log is at version %d' % (\n    len(tries), len([t for t in tries if t == tries[0] and t != 'accepted']), b.version(), load().version()))\nprint('stale handle: the refused tries left %d more files that no commit lists' % (accounting()[2] - never_before))\nb = load()\nb.update(updates={'status': \"'REFUNDED'\"}, predicate='order_id = 15')\nprint('stale handle: after a reload the update works | version %d' % load().version())\n",
  "delta_rows.py": "\"\"\"Changing rows in a Delta table: time travel, a delete, an update, a merge that brings a deleted order back, a restore, the delete of a whole day, and the change data feed.\n\nStarts from the table of delta_tour.py (three days, 150 orders).\n\"\"\"\nimport json\nimport pathlib\n\nimport pyarrow as pa\nfrom deltalake import DeltaTable, write_deltalake\n\nimport lakes\nimport shop\n\nPATH = 'lake/delta/orders'\nROOT = pathlib.Path(PATH)\ntable = lakes.delta_orders(path=PATH)\n\n\ndef rows(t):\n    return t.to_pyarrow_dataset().to_table().num_rows\n\n\ndef order_ids(t):\n    return set(t.to_pyarrow_dataset().to_table().column('order_id').to_pylist())\n\n\ndef commit(version):\n    \"\"\"The actions of one log file: (commitInfo, adds, removes).\"\"\"\n    actions = [json.loads(line) for line in (ROOT / '_delta_log' / ('%020d.json' % version)).read_text().splitlines()]\n    return actions[0]['commitInfo'], [a['add'] for a in actions if 'add' in a], [a['remove'] for a in actions if 'remove' in a]\n\n\ndef describe(version):\n    info, adds, removes = commit(version)\n    m = info['operationMetrics']\n    return 'version %d | %s | removes %d files, adds %d files | %s' % (\n        version, info['operation'], len(removes), len(adds), ', '.join('%s %s' % (k.replace('num_', '').replace('_', ' '), m[k]) for k in sorted(m) if k.startswith('num_') and k.endswith('rows')))\n\n\n# 1. Every commit made a version, and a version can be read as it was.\nfor v in range(table.version() + 1):\n    print('time travel: version %d holds %d rows' % (v, rows(DeltaTable(PATH, version=v))))\n\n# 2. Order 5 was entered twice. Delete it.\ntable.delete('order_id = 5')\ntable = DeltaTable(PATH)\nprint('delete: order 5 | %d rows now' % rows(table))\nprint('delete: %s' % describe(table.version()))\ninfo, adds, removes = commit(table.version())\nprint('delete: a remove action holds %s' % ', '.join(sorted(removes[0])))\nprint('delete: the file added holds %d records' % json.loads(adds[0]['stats'])['numRecords'])\n\n# 3. A status change for orders 1 to 10.\ntable.update(updates={'status': \"'SHIPPED'\"}, predicate='order_id <= 10')\ntable = DeltaTable(PATH)\nprint('update: orders 1 to 10 are SHIPPED | %d of them are in the table' % len([i for i in order_ids(table) if i <= 10]))\nprint('update: %s' % describe(table.version()))\n\n# 4. The same batch of changes arrives from a source that never heard of the delete, together with 5 new orders of day 4.\nchanges = shop.with_day(shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED'))\nbatch = pa.concat_tables([changes, shop.with_day(shop.orders(4, count=5))])\nbefore_merge = table.version()\ntable = DeltaTable(PATH)\nresult = (table.merge(source=batch, predicate='t.order_id = s.order_id and t.ordered_day = s.ordered_day', source_alias='s', target_alias='t')\n          .when_matched_update_all().when_not_matched_insert_all().execute())\ntable = DeltaTable(PATH)\nprint('merge: %d rows in | updated %d | inserted %d | the table has %d rows' % (batch.num_rows, result['num_target_rows_updated'], result['num_target_rows_inserted'], rows(table)))\nprint('merge: one call made %d version | %s' % (table.version() - before_merge, describe(table.version()).split(' | ')[1]))\nprint('merge: order 5 is %s' % ('back in the table' if 5 in order_ids(table) else 'still gone'))\n\n# 5. Go back to the version before the merge. The restore is a new commit, and the old versions stay.\ntable.restore(before_merge)\ntable = DeltaTable(PATH)\nprint('restore: version %d | the table has %d rows, order 5 is %s | the log has %d versions' % (table.version(), rows(table), 'back' if 5 in order_ids(table) else 'gone', table.version() + 1))\nprint('restore: %s' % commit(table.version())[0]['operation'])\n\n# 6. What a reader sees between two versions: the files that the commits added.\nadds_after_0 = [a for v in (1, 2) for a in commit(v)[1] if a['dataChange']]\nprint('incremental: the commits after version 0 up to version 2 added %d files with %d rows' % (len(adds_after_0), sum(json.loads(a['stats'])['numRecords'] for a in adds_after_0)))\n\n# 7. Delete a whole day. Every file of the partition matches, so no data file is written.\ntable.delete(\"ordered_day = '2026-03-03'\")\ntable = DeltaTable(PATH)\nprint('drop day: %d rows now | %s' % (rows(table), describe(table.version())))\ninfo, adds, removes = commit(table.version())\nprint('drop day: the data file is %s' % ('still on disk' if (ROOT / removes[0]['path']).exists() else 'gone'))\n\n# 8. A table that records its changes. The log of this one gets change files in a folder of their own.\nCDF = 'lake/delta/orders_cdf'\nwrite_deltalake(CDF, shop.with_day(shop.orders(1, count=10)), partition_by=['ordered_day'], configuration={'delta.enableChangeDataFeed': 'true'})\nt = DeltaTable(CDF)\nt.update(updates={'status': \"'SHIPPED'\"}, predicate='order_id <= 3')\nt = DeltaTable(CDF)\nt.delete('order_id = 10')\nt = DeltaTable(CDF)\nfeed = pa.table(t.load_cdf(starting_version=0).read_all())\nchanges = sorted(zip(feed.column('_commit_version').to_pylist(), feed.column('_change_type').to_pylist(), feed.column('order_id').to_pylist(), feed.column('status').to_pylist()))\nprint('feed: %d changes in %d versions' % (len(changes), t.version() + 1))\nfor version, kind, order_id, status in changes:\n    if version > 0 and order_id in (1, 2, 3, 10):\n        print('change: version %d | %s | order %d | %s' % (version, kind, order_id, status))\nprint('feed: the first %d changes are the inserts of version 0' % len([c for c in changes if c[0] == 0]))\nprint('feed: %d files are in the change folder' % len(list((pathlib.Path(CDF) / '_change_data').rglob('*.parquet'))))\n",
  "delta_tour.py": "\"\"\"The Delta table of Brewline orders: create it, load three days, then read the log that makes the files a table.\n\nEverything is written to lake/delta/orders. The names of the data files hold random ids, so the recording of this program replaces each id with a short label.\nNeeds deltalake (delta-rs) and pyarrow.\n\"\"\"\nimport datetime\nimport json\nimport pathlib\nimport shutil\n\nfrom deltalake import DeltaTable, write_deltalake\n\nimport shop\n\nshutil.rmtree('lake', ignore_errors=True)\nPATH = 'lake/delta/orders'\n\n# 1. The first write creates the table. The partition column is a real column, so the writer adds it.\nfor day in (1, 2, 3):\n    write_deltalake(PATH, shop.with_day(shop.orders(day)), partition_by=['ordered_day'], mode='append')\ntable = DeltaTable(PATH)\nROOT = pathlib.Path(PATH)\n\n# 2. What is on disk.\ndata = sorted(p for p in ROOT.rglob('*.parquet'))\nlog = sorted((ROOT / '_delta_log').glob('*.json'))\nprint('disk: %d data files in %d folders' % (len(data), len({p.parent for p in data})))\nprint('disk: %d log files, one for each commit, numbered from 0' % len(log))\nprint('disk: the data files hold %d bytes' % sum(p.stat().st_size for p in data))\n\n# 3. The log, one commit at a time.\nfor f in log:\n    actions = [json.loads(line) for line in f.read_text().splitlines()]\n    kinds = [next(iter(a)) for a in actions]\n    info = actions[0]['commitInfo']\n    print('commit: %s | %s | %s | %d rows added' % (f.name, info['operation'], ', '.join(kinds), info['operationMetrics']['num_added_rows']))\n\n# 4. The first commit also holds the protocol and the schema.\nfirst = [json.loads(line) for line in log[0].read_text().splitlines()]\nprotocol = [a['protocol'] for a in first if 'protocol' in a][0]\nmeta = [a['metaData'] for a in first if 'metaData' in a][0]\nprint('protocol: readers need version %d, writers need version %d' % (protocol['minReaderVersion'], protocol['minWriterVersion']))\nfor f in json.loads(meta['schemaString'])['fields']:\n    print('column: %s | %s | %s' % (f['name'], f['type'], 'nullable' if f['nullable'] else 'required'))\nprint('partition columns: %s' % ', '.join(meta['partitionColumns']))\n\n# 5. Reading is replaying: the live files are the files that were added and not removed.\nlive = {}\nfor f in log:\n    for line in f.read_text().splitlines():\n        a = json.loads(line)\n        if 'add' in a:\n            live[a['add']['path']] = a['add']\n        if 'remove' in a:\n            live.pop(a['remove']['path'], None)\nprint('replay: %d log files give %d live files and %d rows' % (len(log), len(live), sum(json.loads(a['stats'])['numRecords'] for a in live.values())))\nprint('replay: delta-rs lists %d files at version %d' % (len(table.file_uris()), table.version()))\nfor path, a in sorted(live.items()):\n    stats = json.loads(a['stats'])\n    lo, hi = stats['minValues'], stats['maxValues']\n    stamp = lambda t: datetime.datetime.fromisoformat(t.replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')\n    print('file: %s | %d records | %d bytes | order_id from %d to %d | customer_id from %d to %d | store_id from %d to %d | ordered_at from %s to %s' % (\n        path, stats['numRecords'], a['size'], lo['order_id'], hi['order_id'], lo['customer_id'], hi['customer_id'], lo['store_id'], hi['store_id'], stamp(lo['ordered_at']), stamp(hi['ordered_at'])))\n\n# 6. A query is planned from the log, before any data file is opened. The log holds the partition value and the smallest and largest value of each column.\nfor label, predicate in [('ordered_at on 2026-03-02', \"ordered_at >= '2026-03-02T00:00:00Z' and ordered_at < '2026-03-03T00:00:00Z'\"),\n                         ('ordered_day = 2026-03-02', \"ordered_day = '2026-03-02'\"), ('order_id = 75', 'order_id = 75'), ('customer_id = 7', 'customer_id = 7')]:\n    print('plan: %s | %d of %d files' % (label, len(table.file_uris(file_pruning_predicate=predicate)), len(live)))\n",
  "iceberg_evolve.py": "\"\"\"Changing the table itself in Iceberg: add, rename and drop a column, then change how new data is partitioned.\n\nStarts from the table of iceberg_tour.py (three days, 150 orders).\n\"\"\"\nimport pyarrow as pa\nimport pyarrow.parquet as pq\nfrom pyiceberg.expressions import EqualTo\nfrom pyiceberg.transforms import BucketTransform\nfrom pyiceberg.types import StringType\n\nimport lakes\nimport shop\n\ncatalog, table = lakes.iceberg_orders()\nLOCATION = table.location()\n\n\ndef reload():\n    return catalog.load_table('sales.orders')\n\n\ndef rel(uri):\n    return uri.replace(LOCATION + '/', '')\n\n\ndef columns(t):\n    return ', '.join('%d %s' % (f.field_id, f.name) for f in t.schema().fields)\n\n\ndef day_rows(day, **extra):\n    \"\"\"The orders of one day, with the column names of the current table, and the extra columns that the table has gained.\"\"\"\n    t = shop.orders(day)\n    if 'amount_cents' in extra:\n        t = t.rename_columns(['order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'amount_cents'])\n    for name, values in extra.items():\n        if name != 'amount_cents':\n            t = t.append_column(name, pa.array(values, pa.string()))\n    return t\n\n\ndef data_files(t):\n    return sorted((rel(r['file_path']), r['spec_id'], r['record_count']) for r in t.inspect.files().to_pylist())\n\n\ndef column_in_file(t, day, field_id):\n    \"\"\"What the data file of one day says about a column: the name that the file gives the field id. The id is stored in the Parquet schema of the file.\"\"\"\n    path = sorted(r['file_path'] for r in t.inspect.files().to_pylist() if 'ordered_day=2026-03-0%d/' % day in r['file_path'])[0]\n    for f in pq.read_schema(path.replace('file://', '')):\n        if (f.metadata or {}).get(b'PARQUET:field_id') == str(field_id).encode():\n            return f.name\n\n\nprint('start: schema %d | columns %s' % (table.schema().schema_id, columns(table)))\nbefore = data_files(table)\n\n# 1. A new column is metadata only. The old files are not touched, and they read as null.\nwith table.update_schema() as change:\n    change.add_column('channel', StringType())\ntable = reload()\nall_rows = table.scan().to_arrow()\nprint('add column: schema %d | columns %s' % (table.schema().schema_id, columns(table)))\nprint('add column: %d rows read, channel is null in %d of them, and the data files are %s' % (\n    all_rows.num_rows, all_rows.column('channel').null_count, 'the same %d files' % len(before) if data_files(table) == before else 'changed'))\n\n# 2. A rename is metadata only too, because a file knows a column by its id and not by its name.\nwith table.update_schema() as change:\n    change.rename_column('total_cents', 'amount_cents')\ntable = reload()\nprint('rename: columns %s' % columns(table))\nprint('rename: the sum of amount_cents over the old files is %d, and the data files are %s' % (\n    sum(table.scan().to_arrow().column('amount_cents').to_pylist()), 'the same files' if data_files(table) == before else 'changed'))\nprint('rename: the file of day 1 still calls field id 6 %s, and the table schema calls it %s' % (column_in_file(table, 1, 6), table.schema().find_column_name(6)))\n\n# 3. Day 4 arrives with the new names and values for the new column.\ntable.append(day_rows(4, amount_cents=True, channel=['app' if i % 2 else 'counter' for i in range(shop.PER_DAY)]))\ntable = reload()\nall_rows = table.scan().to_arrow()\nprint('append: %d rows | channel is null in %d and filled in %d' % (all_rows.num_rows, all_rows.column('channel').null_count, all_rows.num_rows - all_rows.column('channel').null_count))\nprint('append: the file of day 4 calls field id 6 %s' % column_in_file(table, 4, 6))\n\n# 4. A column that is dropped and added again is a new column: ids are never used twice.\nwith table.update_schema() as change:\n    change.delete_column('channel')\ntable = reload()\nwith table.update_schema() as change:\n    change.add_column('channel', StringType())\ntable = reload()\nall_rows = table.scan().to_arrow()\nprint('drop and add: columns %s' % columns(table))\nprint('drop and add: channel is filled in %d of %d rows, so the old values are not back' % (all_rows.num_rows - all_rows.column('channel').null_count, all_rows.num_rows))\n\n# 5. The partitioning can change too. Old files keep the layout that they were written with.\nwith table.update_spec() as change:\n    change.add_field('store_id', BucketTransform(4), 'store_bucket')\ntable = reload()\nfor spec in table.specs().values():\n    print('spec: %d | %s' % (spec.spec_id, ', '.join('%s(%s)' % (f.transform, table.schema().find_column_name(f.source_id)) for f in spec.fields)))\nfor day in (5, 6):\n    table.append(day_rows(day, amount_cents=True, channel=['app'] * shop.PER_DAY))\ntable = reload()\nfiles = data_files(table)\nfor spec_id in (0, 1):\n    mine = [f for f in files if f[1] == spec_id]\n    print('layout: spec %d | %d files | %d rows | for example %s' % (spec_id, len(mine), sum(f[2] for f in mine), mine[0][0]))\n\n# 6. One query is planned over both layouts.\nfor label, expr in [('store_id = 3', EqualTo('store_id', 3)), ('customer_id = 7', EqualTo('customer_id', 7))]:\n    planned = [t.file for t in table.scan(row_filter=expr).plan_files()]\n    print('plan: %s | %d of %d files | spec 0: %d of %d, spec 1: %d of %d' % (\n        label, len(planned), len(files), len([f for f in planned if f.spec_id == 0]), len([f for f in files if f[1] == 0]), len([f for f in planned if f.spec_id == 1]), len([f for f in files if f[1] == 1])))\n",
  "iceberg_health.py": "\"\"\"Keeping an Iceberg table healthy: a stream of tiny appends, a rewrite that joins the small files, expired snapshots, files that no snapshot lists, and the erasure of one customer.\n\nStarts from an empty orders table. PyIceberg 0.12 has no rewrite_data_files and its expire_snapshots deletes no files,\nso the rewrite is a read and an overwrite, and the cleanup of the files is a walk over the folder that this program does itself.\n\"\"\"\nimport datetime\nimport pathlib\n\nimport duckdb\nfrom pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan\n\nimport lakes\nimport shop\n\ncatalog, table = lakes.iceberg_orders(days=())\nLOCATION = table.location()\nROOT = pathlib.Path(LOCATION.replace('file://', ''))\n\n\ndef reload():\n    return catalog.load_table('sales.orders')\n\n\ndef rel(uri):\n    return uri.replace(LOCATION + '/', '')\n\n\ndef on_disk():\n    \"\"\"The files of the table folder by kind.\"\"\"\n    files = [p for p in ROOT.rglob('*') if p.is_file()]\n    return {\n        'data files': sorted(p for p in files if p.suffix == '.parquet'),\n        'manifests': sorted(p for p in files if p.name.endswith('.avro') and not p.name.startswith('snap-')),\n        'manifest lists': sorted(p for p in files if p.name.startswith('snap-')),\n        'metadata files': sorted(p for p in files if p.name.endswith('.metadata.json')),\n    }\n\n\ndef say_disk(label):\n    print('%s: on disk %s' % (label, ', '.join('%d %s' % (len(v), k) for k, v in on_disk().items())))\n\n\ndef listed(t):\n    \"\"\"Every file that some snapshot of the table still lists: its manifest list, its manifests and its data files.\"\"\"\n    keep = set()\n    for s in t.snapshots():\n        keep.add(rel(s.manifest_list))\n        for m in s.manifests(t.io):\n            keep.add(rel(m.manifest_path))\n            for e in m.fetch_manifest_entry(t.io, discard_deleted=True):\n                keep.add(rel(e.data_file.file_path))\n    return keep\n\n\ndef orphans(t):\n    keep = listed(t)\n    return [p for kind in ('data files', 'manifests', 'manifest lists') for p in on_disk()[kind] if str(p.relative_to(ROOT)) not in keep]\n\n\ndef expire_all_but_current(t):\n    t.maintenance.expire_snapshots().older_than(datetime.datetime.now() + datetime.timedelta(minutes=1)).commit()\n    return reload()\n\n\ndef customer_rows_on_disk(customer):\n    \"\"\"The rows of one customer that a plain read of the Parquet files in the data folder finds, and the number of files that hold them. No table, no snapshot, no metadata.\"\"\"\n    con = duckdb.connect()\n    return con.execute(\n        \"select count(*), count(distinct filename) from read_parquet('%s/data/**/*.parquet', filename = true) where customer_id = %d\" % (ROOT, customer)).fetchone()\n\n\n# 1. A stream writes five orders every time. 60 batches, 20 for each day.\nfor k in range(60):\n    table.append(shop.orders(1 + k // 20, first=5 * k + 1, count=5))\ntable = reload()\nfiles = table.inspect.files().to_pylist()\nday2 = And(GreaterThanOrEqual('ordered_at', '2026-03-02T00:00:00+00:00'), LessThan('ordered_at', '2026-03-03T00:00:00+00:00'))\nprint('stream: 60 appends | %d data files | %d snapshots | %d rows' % (len(files), len(table.snapshots()), len(table.scan().to_arrow())))\nprint('stream: a data file holds %d rows | together the files hold %d bytes' % (files[0]['record_count'], sum(f['file_size_in_bytes'] for f in files)))\nprint('stream: the current snapshot lists %d manifests' % len(table.current_snapshot().manifests(table.io)))\nprint('stream: a query for the orders of one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(files)))\nsay_disk('stream')\n\n# 2. Join the small files. This reads the table and writes it again, one file for each day.\nbefore_rewrite = table.current_snapshot().snapshot_id\ntable.overwrite(table.scan().to_arrow().sort_by('order_id'))\ntable = reload()\nfiles = table.inspect.files().to_pylist()\nprint('rewrite: the table has %d data files now, with %s rows' % (len(files), ' and '.join(str(f['record_count']) for f in sorted(files, key=lambda f: f['file_path']))))\nprint('rewrite: the snapshots are %d now, the last two are %s' % (len(table.snapshots()), ' and '.join(s.summary.operation.value for s in table.snapshots()[-2:])))\nprint('rewrite: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(files)))\nsay_disk('rewrite')\nprint('rewrite: no file was deleted, the %d small files are still listed by the old snapshots | %d files are listed by no snapshot' % (len(on_disk()['data files']) - len(files), len(orphans(table))))\nprint('rewrite: time travel to the snapshot before the rewrite still reads %d rows' % len(table.scan(snapshot_id=before_rewrite).to_arrow()))\n\n# 3. Expire the old snapshots. Their metadata goes, and with it the way back to the old state.\nfirst = table.snapshots()[0].snapshot_id\ntable = expire_all_but_current(table)\nprint('expire: %d snapshot is left' % len(table.snapshots()))\ntry:\n    table.scan(snapshot_id=first).to_arrow()\n    print('expire: time travel to the first snapshot still works')\nexcept Exception as error:\n    print('expire: time travel to the first snapshot fails | %s: %s' % (type(error).__name__, str(error).split('\\n')[0][:90]))\nsay_disk('expire')\nlost = orphans(table)\nprint('expire: %d files on disk are listed by no snapshot now | %d of them are data files' % (len(lost), len([p for p in lost if p.suffix == '.parquet'])))\nprint('expire: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(table.inspect.files())))\n\n# 4. Delete the orphans. A writer that is still busy has files in the folder that no snapshot lists yet, so a real cleanup skips every file younger than a few days.\nfor p in lost:\n    p.unlink()\ntable = reload()\nsay_disk('cleanup')\nprint('cleanup: the table still reads %d rows | %d orphans left' % (len(table.scan().to_arrow()), len(orphans(table))))\nprint('cleanup: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(table.inspect.files())))\n\n# 5. A customer asks to be forgotten. Customer 7 has orders on every day.\nhad = len(table.scan(row_filter=EqualTo('customer_id', 7)).to_arrow())\nbefore = table.current_snapshot().snapshot_id\ntable.delete(EqualTo('customer_id', 7))\ntable = reload()\ns = table.current_snapshot().summary.additional_properties\nprint('erase: customer 7 had %d orders | the delete made one %s snapshot | data files deleted %s, added %s | records deleted %s, added %s' % (\n    had, table.current_snapshot().summary.operation.value, s['deleted-data-files'], s['added-data-files'], s['deleted-records'], s['added-records']))\nprint('erase: the table reads %d rows, %d of customer 7' % (len(table.scan().to_arrow()), len(table.scan(row_filter=EqualTo('customer_id', 7)).to_arrow())))\nprint('erase: time travel to the snapshot before the delete reads %d orders of customer 7' % len(table.scan(snapshot_id=before, row_filter=EqualTo('customer_id', 7)).to_arrow()))\nrows, n_files = customer_rows_on_disk(7)\nprint('erase: a plain read of the Parquet files finds %d orders of customer 7 in %d files' % (rows, n_files))\n\n# 6. The delete is not the end. Expire the snapshot before it, then delete the files that nothing lists.\ntable = expire_all_but_current(table)\nfor p in orphans(table):\n    p.unlink()\ntable = reload()\nrows, n_files = customer_rows_on_disk(7)\nprint('erase: after expire and cleanup a plain read of the files finds %d orders of customer 7 | the table reads %d rows' % (rows, len(table.scan().to_arrow())))\ntry:\n    table.scan(snapshot_id=before).to_arrow()\nexcept Exception as error:\n    print('erase: time travel to the snapshot before the delete fails | %s' % type(error).__name__)\nsay_disk('erase')\n",
  "iceberg_race.py": "\"\"\"Two writers on one Iceberg table: appends that retry, deletes of the same file, schema changes from a stale table, a retry on a stale table object, a reader that holds an old snapshot, and a writer that dies before its commit.\n\nStarts from the table of iceberg_tour.py (three days, 150 orders). Each writer is a Table object that was loaded at the same moment.\nThe catalog is the only place where the writers meet: the swap of the pointer succeeds for one of them.\n\"\"\"\nimport logging\nimport pathlib\n\nfrom pyiceberg.expressions import EqualTo\nfrom pyiceberg.types import StringType\n\nimport lakes\nimport shop\n\ncatalog, table = lakes.iceberg_orders()\nLOCATION = table.location()\nROOT = pathlib.Path(LOCATION.replace('file://', ''))\n\n\ndef rel(uri):\n    return uri.replace(LOCATION + '/', '')\n\n\ndef load():\n    return catalog.load_table('sales.orders')\n\n\ndef rows(t):\n    return len(t.scan().to_arrow())\n\n\ndef ids(t):\n    return set(t.scan().to_arrow().column('order_id').to_pylist())\n\n\nclass Retries(logging.Handler):\n    \"\"\"Counts the lines that PyIceberg logs when it retries a commit.\"\"\"\n\n    def __init__(self):\n        super().__init__(logging.WARNING)\n        self.count = 0\n\n    def emit(self, record):\n        if 'retrying' in record.getMessage():\n            self.count += 1\n\n\nretries = Retries()\nlogging.getLogger('pyiceberg.table').addHandler(retries)\nlogging.getLogger('pyiceberg.table').propagate = False\n\n# The catalog answers every commit. This wrapper says what it answered.\nattempts = []\nreal_commit = catalog.commit_table\n\n\ndef watched_commit(tbl, requirements, updates):\n    try:\n        out = real_commit(tbl, requirements, updates)\n        attempts.append('accepted')\n        return out\n    except Exception as error:\n        attempts.append('refused: ' + str(error).split('\\n')[0])\n        raise\n\n\ncatalog.commit_table = watched_commit\n\n\ndef attempts_since(n):\n    return attempts[n:]\n\n\ndef kind(p):\n    \"\"\"What a file of the table folder is, from its name.\"\"\"\n    if p.suffix == '.parquet':\n        return 'data file'\n    return 'manifest list' if p.name.startswith('snap-') else 'manifest'\n\n\ndef say_files(paths):\n    \"\"\"A list of file names as text: how many files of each kind.\"\"\"\n    names = [pathlib.Path(x) for x in paths]\n    found = [(k, len([x for x in names if kind(x) == k])) for k in ('data file', 'manifest', 'manifest list')]\n    return ', '.join('%d %s%s' % (n, k, '' if n == 1 else 's') for k, n in found if n) or 'none'\n\n\ndef unlisted(t):\n    \"\"\"The files of the table folder (without the metadata files) that no snapshot of the table lists.\"\"\"\n    listed = set()\n    for s in t.snapshots():\n        listed.add(rel(s.manifest_list))\n        for m in s.manifests(t.io):\n            listed.add(rel(m.manifest_path))\n            for e in m.fetch_manifest_entry(t.io):\n                listed.add(rel(e.data_file.file_path))\n    return sorted(str(p.relative_to(ROOT)) for p in ROOT.rglob('*') if p.is_file() and not p.name.endswith('.metadata.json') and str(p.relative_to(ROOT)) not in listed)\n\n\n# 1. Two appends. Both writers loaded the table at the same moment, and the first one commits first.\na, b = load(), load()\na.append(shop.orders(4))\nmark = len(attempts)\nb.append(shop.orders(5))\nafter = load()\nprint('appends: both writers appended 50 orders | the table has %d rows and %d snapshots' % (rows(after), len(after.snapshots())))\nprint('appends: the second writer was refused %d time and retried %d time | %s' % (len([x for x in attempts_since(mark) if x.startswith('refused')]), retries.count, ' | then '.join(attempts_since(mark))))\nprint('appends: the snapshots have the sequence numbers %s, and the last two list %s data files' % (\n    ', '.join(str(s.sequence_number) for s in after.snapshots()), ' and '.join(s.summary.additional_properties['total-data-files'] for s in after.snapshots()[-2:])))\nprint('appends: files that no snapshot lists | %s' % say_files(unlisted(after)))\n\n# 2. Two deletes. The writers want to remove different orders. First the orders are in different files, then in the same file.\nfor label, mine, theirs in [('different files', 5, 75), ('the same file', 6, 7)]:\n    a, b = load(), load()\n    a.delete(EqualTo('order_id', mine))\n    mark = len(attempts)\n    retries.count = 0\n    try:\n        b.delete(EqualTo('order_id', theirs))\n        outcome = 'the second delete was accepted after %d retry' % retries.count\n    except Exception as error:\n        outcome = 'the second delete failed after %d retry | %s: %s' % (retries.count, type(error).__name__, str(error).split('\\n')[0][:150])\n    after = load()\n    print('deletes in %s: orders %d and %d | %s' % (label, mine, theirs, outcome))\n    print('deletes in %s: order %d is %s and order %d is %s | the table has %d rows' % (\n        label, mine, 'gone' if mine not in ids(after) else 'still there', theirs, 'gone' if theirs not in ids(after) else 'still there', rows(after)))\n    print('deletes in %s: the catalog answered the second writer | %s' % (label, ' | then '.join(attempts_since(mark))))\n    print('deletes in %s: files that no snapshot lists | %s' % (label, say_files(unlisted(after))))\n\n# 3. Two writers change the schema. Nothing can be merged here, because the second one built on a schema that no longer is the current one.\na, b = load(), load()\nwith a.update_schema() as change:\n    change.add_column('channel', StringType())\ntry:\n    with b.update_schema() as change:\n        change.add_column('region', StringType())\n    print('schema: the second change was accepted')\nexcept Exception as error:\n    message = str(error).split('\\n')[0]\n    print('schema: the second change failed | %s: %s' % (type(error).__name__, message))\n    same = 0\n    for attempt in range(3):\n        try:\n            with b.update_schema() as change:\n                change.add_column('region', StringType())\n        except Exception as again:\n            same += str(again).split('\\n')[0] == message\n    print('schema: three more tries on the same table object | %d failed with the same message | the object still thinks the schema id is %d, the catalog says %d' % (\n        same, b.metadata.current_schema_id, load().metadata.current_schema_id))\nb = load()\nwith b.update_schema() as change:\n    change.add_column('region', StringType())\nprint('schema: after a reload the same change works | the columns are %s' % ', '.join(f.name for f in load().schema().fields))\n\n# 4. A reader that holds the table while a writer commits sees one state, never half of a commit.\nreader = load()\nbefore = rows(reader)\nwriter = load()\nwriter.append(shop.orders(6, count=20))\nprint('reader: it read %d rows before the commit and %d rows after it | a new reader reads %d rows' % (before, rows(reader), rows(load())))\n\n# 5. A writer dies after it has written its files and before the catalog swaps the pointer.\ndef data_folder_files():\n    return sorted(p for p in ROOT.rglob('*') if p.is_file() and not p.name.endswith('.metadata.json'))\n\n\ngood = load()\nfiles_before = data_folder_files()\nprint('crash: before it the table reads %d rows | files that no snapshot lists | %s' % (rows(good), say_files(unlisted(good))))\n\n\ndef dies(*args, **kwargs):\n    raise RuntimeError('the writer was killed before the commit')\n\n\ncatalog.commit_table = dies\ntry:\n    good.append(shop.orders(7, count=30))\nexcept RuntimeError as error:\n    print('crash: %s' % error)\ncatalog.commit_table = watched_commit\nleft = [p for p in data_folder_files() if p not in files_before]\ntable = load()\nprint('crash: the table reads %d rows, as before | the writer left %s on disk' % (rows(table), say_files(left)))\nprint('crash: files that no snapshot lists now | %s' % say_files(unlisted(table)))\n",
  "iceberg_rows.py": "\"\"\"Changing rows in an Iceberg table: time travel, a delete, an upsert that brings a deleted order back, a tag, a rollback and the delete of a whole day.\n\nStarts from the table of iceberg_tour.py (three days, 150 orders).\n\"\"\"\nimport pathlib\n\nimport pyarrow as pa\nfrom pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan\n\nimport lakes\nimport shop\n\ncatalog, table = lakes.iceberg_orders()\nLOCATION = table.location()\n\n\ndef reload():\n    return catalog.load_table('sales.orders')\n\n\ndef commits():\n    \"\"\"Every commit writes one metadata file, so the files count the commits (the first one created the table).\"\"\"\n    return len(list(pathlib.Path(LOCATION.replace('file://', '')).joinpath('metadata').glob('*.metadata.json')))\n\n\ndef rel(uri):\n    return uri.replace(LOCATION + '/', '')\n\n\ndef rows(t, **kw):\n    return len(t.scan(**kw).to_arrow())\n\n\ndef order_ids(t):\n    return set(t.scan().to_arrow().column('order_id').to_pylist())\n\n\ndef entries(t):\n    \"\"\"Every entry of every manifest of the current snapshot, deleted ones included, as (status, file, records). They are sorted, because the manifests of one commit have no fixed order.\"\"\"\n    out = []\n    for m in t.current_snapshot().manifests(t.io):\n        for e in m.fetch_manifest_entry(t.io, discard_deleted=False):\n            out.append((e.status.name, rel(e.data_file.file_path), e.data_file.record_count))\n    return sorted(out, key=lambda x: (x[2] == 0, x[1].split('/')[1], x[0] == 'DELETED'))\n\n\n# 1. Every append made a snapshot, and a snapshot can be read as it was.\nfor s in table.snapshots():\n    print('time travel: snapshot with sequence %d holds %d rows' % (s.sequence_number, rows(table, snapshot_id=s.snapshot_id)))\nfirst, third = table.snapshots()[0].snapshot_id, table.snapshots()[2].snapshot_id\n\n# 2. Order 5 was entered twice. Delete it.\ntable.delete(EqualTo('order_id', 5))\ntable = reload()\ns = table.current_snapshot().summary.additional_properties\nprint('delete: order 5 | %d rows now | operation %s | data files deleted %s, added %s | records deleted %s, added %s' % (\n    rows(table), table.current_snapshot().summary.operation.value, s['deleted-data-files'], s['added-data-files'], s['deleted-records'], s['added-records']))\nprint('delete: the new snapshot lists %d manifests' % len(table.current_snapshot().manifests(table.io)))\nfor status, path, records in entries(table):\n    print('entry: %s | %s | %d records' % (status, path, records))\n\n# 3. A batch of status changes for orders 1 to 10 arrives from a source that never heard of the delete, together with 5 new orders of day 4.\nchanges = shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED')\nbatch = pa.concat_tables([changes, shop.orders(4, count=5)])\nbefore = len(table.snapshots())\ncommits_before = commits()\nresult = table.upsert(batch, join_cols=['order_id'])\ntable = reload()\nprint('upsert: %d rows in | updated %d | inserted %d | the table has %d rows' % (batch.num_rows, result.rows_updated, result.rows_inserted, rows(table)))\nprint('upsert: one call made %d snapshots in %d commit | %s' % (len(table.snapshots()) - before, commits() - commits_before, ', '.join(s.summary.operation.value for s in table.snapshots()[before:])))\nprint('upsert: order 5 is %s' % ('back in the table' if 5 in order_ids(table) else 'still gone'))\n\n# 4. Name the snapshot before the upsert, and go back to it.\nbefore_upsert = table.snapshots()[before - 1].snapshot_id\ntable.manage_snapshots().create_tag(before_upsert, 'before-upsert').commit()\ntable = reload()\nprint('tag: before-upsert names snapshot with sequence %d and reads %d rows' % (table.snapshot_by_id(before_upsert).sequence_number, rows(table, snapshot_id=table.snapshot_by_name('before-upsert').snapshot_id)))\ntable.manage_snapshots().rollback_to_snapshot(before_upsert).commit()\ntable = reload()\nprint('rollback: the table has %d rows, order 5 is %s, and it still keeps %d snapshots' % (rows(table), 'back' if 5 in order_ids(table) else 'gone', len(table.snapshots())))\n\n# 5. What a reader can see between two snapshots.\nchanged = table.incremental_append_scan(from_snapshot_id_exclusive=first, to_snapshot_id_inclusive=third).to_arrow()\nprint('incremental: the appends after snapshot 1 up to snapshot 3 hold %d rows' % len(changed))\n\n# 6. Delete a whole day. Every row of the file matches, so the file only leaves the metadata.\nday3 = And(GreaterThanOrEqual('ordered_at', '2026-03-03T00:00:00+00:00'), LessThan('ordered_at', '2026-03-04T00:00:00+00:00'))\ntable.delete(day3)\ntable = reload()\ns = table.current_snapshot().summary.additional_properties\nprint('drop day: %d rows now | operation %s | data files deleted %s, added %s | records deleted %s, added %s' % (\n    rows(table), table.current_snapshot().summary.operation.value, s['deleted-data-files'], s.get('added-data-files', '0'), s['deleted-records'], s.get('added-records', '0')))\n",
  "iceberg_tour.py": "\"\"\"The Iceberg table of Brewline orders: create it, load three days, then follow the pointers from the catalog down to the data files.\n\nEverything is written to lake/iceberg. The names of the files hold random ids, so the recording of this program replaces each id with a short label.\nNeeds pyiceberg, pyiceberg-core, pyarrow and fastavro.\n\"\"\"\nimport datetime\nimport pathlib\nimport shutil\nimport sqlite3\nimport json\n\nimport fastavro\nfrom pyiceberg.catalog.sql import SqlCatalog\nfrom pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan\nfrom pyiceberg.partitioning import PartitionField, PartitionSpec\nfrom pyiceberg.schema import Schema\nfrom pyiceberg.transforms import DayTransform\nfrom pyiceberg.types import LongType, NestedField, StringType, TimestamptzType\n\nimport shop\n\nshutil.rmtree('lake', ignore_errors=True)\nLAKE = pathlib.Path('lake/iceberg').resolve()\nLAKE.mkdir(parents=True)\n\n# 1. A catalog that keeps one row for each table, and a table that is partitioned by the day of ordered_at.\ncatalog = SqlCatalog('brewline', uri='sqlite:///%s/catalog.db' % LAKE, warehouse='file://%s/warehouse' % LAKE)\ncatalog.create_namespace('sales')\nschema = Schema(\n    NestedField(1, 'order_id', LongType(), required=True),\n    NestedField(2, 'customer_id', LongType()),\n    NestedField(3, 'store_id', LongType()),\n    NestedField(4, 'ordered_at', TimestamptzType()),\n    NestedField(5, 'status', StringType()),\n    NestedField(6, 'total_cents', LongType()),\n)\nspec = PartitionSpec(PartitionField(source_id=4, field_id=1000, transform=DayTransform(), name='ordered_day'))\ntable = catalog.create_table('sales.orders', schema=schema, partition_spec=spec)\nfor day in (1, 2, 3):\n    table.append(shop.orders(day))\ntable = catalog.load_table('sales.orders')\n\nLOCATION = table.location()\nROOT = pathlib.Path(LOCATION.replace('file://', ''))\n\n\ndef rel(uri):\n    return uri.replace(LOCATION + '/', '')\n\n\ndef day(days):\n    return datetime.date(1970, 1, 1) + datetime.timedelta(days=days)\n\n\ndef micros(b):\n    return datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc) + datetime.timedelta(microseconds=int.from_bytes(b, 'little', signed=True))\n\n\n# 2. What is on disk.\nfiles = [p for p in ROOT.rglob('*') if p.is_file()]\nkinds = {\n    'data files': [p for p in files if p.suffix == '.parquet'],\n    'metadata files': [p for p in files if p.name.endswith('.metadata.json')],\n    'manifest lists': [p for p in files if p.name.startswith('snap-')],\n    'manifests': [p for p in files if p.name.endswith('-m0.avro')],\n}\nfor kind, found in kinds.items():\n    print('disk: %d %s' % (len(found), kind))\nprint('disk: the data files hold %d bytes' % sum(p.stat().st_size for p in kinds['data files']))\n\n# 3. The catalog holds one pointer for the table.\nrow = sqlite3.connect(LAKE / 'catalog.db').execute('select table_namespace, table_name, metadata_location, previous_metadata_location from iceberg_tables').fetchone()\nprint('catalog: %s.%s points to %s' % (row[0], row[1], rel(row[2])))\nprint('catalog: the pointer was %s before the last commit' % rel(row[3]))\n\n# 4. The metadata file that the pointer names.\nmeta = json.load(open(row[2].replace('file://', '')))\nprint('metadata: format version %d, %d columns, current snapshot is the one with sequence number %d' % (meta['format-version'], len(meta['schemas'][-1]['fields']), meta['last-sequence-number']))\nnames = {f['id']: f['name'] for f in meta['schemas'][-1]['fields']}\nfor f in meta['schemas'][-1]['fields']:\n    print('column: id %d | %s | %s | %s' % (f['id'], f['name'], f['type'], 'required' if f['required'] else 'optional'))\nfor p in meta['partition-specs']:\n    print('spec: %d | %s' % (p['spec-id'], ', '.join('%s(%s) as %s' % (f['transform'], names[f['source-id']], f['name']) for f in p['fields'])))\nfor s in sorted(meta['snapshots'], key=lambda s: s['sequence-number']):\n    m = s['summary']\n    print('snapshot: sequence %d | %s | +%s files | +%s records | %s records in total | %s' % (s['sequence-number'], m['operation'], m['added-data-files'], m['added-records'], m['total-records'], rel(s['manifest-list'])))\ncurrent = [s for s in meta['snapshots'] if s['snapshot-id'] == meta['current-snapshot-id']][0]\nprint('metadata: the table is at snapshot %s, branch main' % meta['refs']['main']['snapshot-id'])\n\n# 5. The manifest list of the current snapshot names its manifests.\nmanifests = list(fastavro.reader(open(current['manifest-list'].replace('file://', ''), 'rb')))\nprint('manifest list: %s names %d manifests' % (rel(current['manifest-list']), len(manifests)))\nfor m in manifests:\n    lo, hi = day(int.from_bytes(m['partitions'][0]['lower_bound'], 'little')), day(int.from_bytes(m['partitions'][0]['upper_bound'], 'little'))\n    print('manifest: %s | added in snapshot %s | %d file | %d rows | days %s to %s' % (rel(m['manifest_path']), m['added_snapshot_id'], m['added_files_count'], m['added_rows_count'], lo, hi))\n\n# 6. One manifest lists data files with their statistics.\nentries = list(fastavro.reader(open(manifests[0]['manifest_path'].replace('file://', ''), 'rb')))\nfor e in entries:\n    d = e['data_file']\n    lower = {x['key']: x['value'] for x in d['lower_bounds']}\n    upper = {x['key']: x['value'] for x in d['upper_bounds']}\n    print('entry: status %d (1 means added) | %s | %d records | %d bytes' % (e['status'], rel(d['file_path']), d['record_count'], d['file_size_in_bytes']))\n    print('entry: partition %s' % d['partition']['ordered_day'])\n    print('entry: order_id from %d to %d' % (int.from_bytes(lower[1], 'little', signed=True), int.from_bytes(upper[1], 'little', signed=True)))\n    print('entry: ordered_at from %s to %s' % (micros(lower[4]).strftime('%Y-%m-%d %H:%M'), micros(upper[4]).strftime('%Y-%m-%d %H:%M')))\n\n# 6b. Every data file has its own bounds. The query planner compares a filter with them.\nbounds = []\nfor m in manifests:\n    for e in fastavro.reader(open(m['manifest_path'].replace('file://', ''), 'rb')):\n        d = e['data_file']\n        lower = {x['key']: x['value'] for x in d['lower_bounds']}\n        upper = {x['key']: x['value'] for x in d['upper_bounds']}\n        number = lambda b, k: int.from_bytes(b[k], 'little', signed=True)\n        bounds.append((str(d['partition']['ordered_day']), number(lower, 1), number(upper, 1), number(lower, 2), number(upper, 2), number(lower, 3), number(upper, 3),\n                       micros(lower[4]).strftime('%Y-%m-%d %H:%M'), micros(upper[4]).strftime('%Y-%m-%d %H:%M')))\nfor b in sorted(bounds):\n    print('bounds: %s | order_id %d to %d | customer_id %d to %d | store_id %d to %d | ordered_at %s to %s' % b)\n\n# 7. A query is planned from this metadata, before any data file is opened.\nday2 = And(GreaterThanOrEqual('ordered_at', '2026-03-02T00:00:00+00:00'), LessThan('ordered_at', '2026-03-03T00:00:00+00:00'))\nfor label, expr in [('ordered_at on 2026-03-02', day2), ('order_id = 75', EqualTo('order_id', 75)), ('customer_id = 7', EqualTo('customer_id', 7))]:\n    planned = sorted(rel(t.file.file_path) for t in table.scan(row_filter=expr).plan_files())\n    print('plan: %s | %d of %d files' % (label, len(planned), len(kinds['data files'])))\n",
  "lakes.py": "\"\"\"The Brewline orders table in both formats, built the way iceberg_tour.py and delta_tour.py build it. The other programs start from these two functions.\"\"\"\nimport atexit\nimport os\nimport pathlib\nimport shutil\nimport sys\n\nfrom deltalake import DeltaTable, write_deltalake\nfrom pyiceberg.catalog.sql import SqlCatalog\nfrom pyiceberg.partitioning import PartitionField, PartitionSpec\nfrom pyiceberg.schema import Schema\nfrom pyiceberg.transforms import DayTransform\nfrom pyiceberg.types import LongType, NestedField, StringType, TimestamptzType\n\nimport shop\n\n\ndef _leave():\n    \"\"\"With delta-rs 1.7 and pyarrow 26, a process that has read a Delta table with the pyarrow dataset can wait for ever when it exits: the thread pool of\n    pyarrow has a worker that never ends. The programs print everything before this runs, so this ends the process by hand and keeps the exit code.\"\"\"\n    sys.stdout.flush()\n    sys.stderr.flush()\n    os._exit(1 if getattr(sys, 'last_exc', None) is not None else 0)\n\n\natexit.register(_leave)\n\n\ndef iceberg_orders(days=(1, 2, 3), folder='lake/iceberg'):\n    \"\"\"A fresh Iceberg table sales.orders in folder/warehouse, with a SQLite catalog in folder/catalog.db. One append for each day. Returns (catalog, table).\"\"\"\n    root = pathlib.Path(folder).resolve()\n    shutil.rmtree(root, ignore_errors=True)\n    root.mkdir(parents=True)\n    catalog = SqlCatalog('brewline', uri='sqlite:///%s/catalog.db' % root, warehouse='file://%s/warehouse' % root)\n    catalog.create_namespace('sales')\n    schema = Schema(\n        NestedField(1, 'order_id', LongType(), required=True),\n        NestedField(2, 'customer_id', LongType()),\n        NestedField(3, 'store_id', LongType()),\n        NestedField(4, 'ordered_at', TimestamptzType()),\n        NestedField(5, 'status', StringType()),\n        NestedField(6, 'total_cents', LongType()),\n    )\n    spec = PartitionSpec(PartitionField(source_id=4, field_id=1000, transform=DayTransform(), name='ordered_day'))\n    table = catalog.create_table('sales.orders', schema=schema, partition_spec=spec)\n    for day in days:\n        table.append(shop.orders(day))\n    return catalog, catalog.load_table('sales.orders')\n\n\ndef delta_orders(days=(1, 2, 3), path='lake/delta/orders', **options):\n    \"\"\"A fresh Delta table at `path`, partitioned by ordered_day, with one append for each day. `options` go to the first write (for example a configuration).\"\"\"\n    shutil.rmtree(path, ignore_errors=True)\n    for k, day in enumerate(days):\n        write_deltalake(path, shop.with_day(shop.orders(day)), partition_by=['ordered_day'], mode='append', **(options if k == 0 else {}))\n    return DeltaTable(path)\n",
  "plain_folder.py": "\"\"\"A folder of Parquet files is not a table. Four things go wrong, and each one is measured with a reader.\n\nThe reader is DuckDB, reading every Parquet file under lake/orders_plain. That is what a dashboard query on a plain folder does.\n\"\"\"\nimport io\nimport pathlib\nimport shutil\n\nimport duckdb\nimport pyarrow.parquet as pq\n\nimport shop\n\nshutil.rmtree('lake', ignore_errors=True)\nFOLDER = pathlib.Path('lake/orders_plain')\ncon = duckdb.connect()\n\n\ndef day_dir(day):\n    path = FOLDER / ('day=2026-03-%02d' % day)\n    path.mkdir(parents=True, exist_ok=True)\n    return path\n\n\ndef count(day=None):\n    where = '' if day is None else \" where ordered_at::date = date '2026-03-%02d'\" % day\n    return con.execute(\"select count(*) from read_parquet('%s/*/*.parquet')%s\" % (FOLDER, where)).fetchone()[0]\n\n\n# 1. A job writes three files, and a dashboard asks after each one.\nprint('1. half a write')\nfor day in (1, 2, 3):\n    pq.write_table(shop.orders(day), day_dir(day) / 'part-0.parquet')\n    print('half: after file %d the reader counts %d rows' % (day, count()))\nprint('half: the job is done at %d rows, and no reader could tell which of those counts was the finished one' % count())\n\n# 2. Order 5 was entered twice, so day 1 has to be written again.\nprint('2. fixing one row')\nfixed = shop.with_status(shop.orders(1), {5}, 'REFUNDED')\nbuf = io.BytesIO()\npq.write_table(fixed, buf)\ndata = buf.getvalue()\ntarget = day_dir(1) / 'part-0.parquet'\nwith open(target, 'wb') as f:                                  # rewrite the file in place\n    f.write(data[:len(data) // 2])\n    f.flush()\n    try:\n        count()\n    except duckdb.Error as e:\n        print('rewrite in place: a reader that arrives halfway fails: %s' % str(e).split('\\n')[0])\n    f.write(data[len(data) // 2:])\nprint('rewrite in place: after the write the reader counts %d rows for day 1' % count(1))\nnew = day_dir(1) / 'part-1.parquet'                            # the careful way: write beside the old file, then delete the old one\npq.write_table(fixed, new)\nprint('rewrite beside: between the new file and the delete the reader counts %d rows for day 1, and the day has %d' % (count(1), shop.PER_DAY))\ntarget.unlink()\nprint('rewrite beside: after the delete the reader counts %d rows for day 1, and the old version of the day is gone' % count(1))\n\n# 3. A new job writes day 4 with a column renamed.\nprint('3. a renamed column')\nrenamed = shop.orders(4).rename_columns(['order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'amount_cents'])\npq.write_table(renamed, day_dir(4) / 'part-0.parquet')\ntotal = sum(sum(shop.orders(d).column('total_cents').to_pylist()) for d in (1, 2, 3, 4))\ntry:\n    con.execute(\"select sum(total_cents) from read_parquet('%s/*/*.parquet')\" % FOLDER).fetchone()\nexcept duckdb.Error as e:\n    print('rename: a plain read fails: %s' % str(e).split('\\n')[0])\nseen = con.execute(\"select sum(total_cents) from read_parquet('%s/*/*.parquet', union_by_name = true)\" % FOLDER).fetchone()[0]\nprint('rename: with union_by_name the sum of total_cents is %d, the real total is %d, and no error was raised' % (seen, total))\n\n# 4. Two jobs write day 5 at the same time, into the same file name.\nprint('4. two writers')\npq.write_table(shop.orders(5, count=25), day_dir(5) / 'part-0.parquet')\npq.write_table(shop.orders(5, first=226, count=25), day_dir(5) / 'part-0.parquet')\nprint('writers: two jobs wrote 25 rows each, the folder holds %d rows for day 5, and neither job saw an error' % count(5))\n",
  "replay_log.py": "\"\"\"Reading a Delta table by hand: replay the log to the live files of every version, starting at a checkpoint when there is one, and compare with delta-rs.\n\nThe table has ten versions: appends, a delete, an update, a merge, a checkpoint, two more appends, a compaction and the delete of a whole day.\n\"\"\"\nimport json\nimport pathlib\n\nimport pyarrow as pa\nimport pyarrow.parquet as pq\nfrom deltalake import DeltaTable, write_deltalake\n\nimport lakes\nimport shop\n\nPATH = 'lake/delta/orders'\nROOT = pathlib.Path(PATH)\nLOG = ROOT / '_delta_log'\n\n\ndef replay(path, version):\n    \"\"\"The live files of a Delta table at one version, as {path: add action}. Returns (files, version where the replay started).\"\"\"\n    log = pathlib.Path(path) / '_delta_log'\n    checkpoints = sorted(int(p.name.split('.')[0]) for p in log.glob('*.checkpoint.parquet') if int(p.name.split('.')[0]) <= version)\n    live, start = {}, -1\n    if checkpoints:\n        start = checkpoints[-1]\n        for add in pq.read_table(log / ('%020d.checkpoint.parquet' % start), columns=['add']).column('add').to_pylist():\n            if add is not None:\n                live[add['path']] = add\n    for v in range(start + 1, version + 1):\n        for line in (log / ('%020d.json' % v)).read_text().splitlines():\n            action = json.loads(line)\n            if 'add' in action:\n                live[action['add']['path']] = action['add']\n            if 'remove' in action:\n                live.pop(action['remove']['path'], None)\n    return live, start\n\n\ndef operation(version):\n    return json.loads((LOG / ('%020d.json' % version)).read_text().splitlines()[0])['commitInfo']['operation']\n\n\ndef rows(t):\n    return t.to_pyarrow_dataset().to_table().num_rows\n\n\n# 1. A table with a history.\ntable = lakes.delta_orders(path=PATH)                                                       # versions 0 to 2\ntable.delete('order_id = 5')                                                                # 3\nDeltaTable(PATH).update(updates={'status': \"'SHIPPED'\"}, predicate='order_id <= 10')        # 4\nbatch = pa.concat_tables([shop.with_day(shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'PACKED')), shop.with_day(shop.orders(4, count=5))])\n(DeltaTable(PATH).merge(source=batch, predicate='t.order_id = s.order_id and t.ordered_day = s.ordered_day', source_alias='s', target_alias='t')\n .when_matched_update_all().when_not_matched_insert_all().execute())                        # 5\nDeltaTable(PATH).create_checkpoint()                                                        # a checkpoint of version 5, no new version\nwrite_deltalake(PATH, shop.with_day(shop.orders(1, first=900, count=5)), partition_by=['ordered_day'], mode='append')   # 6\nwrite_deltalake(PATH, shop.with_day(shop.orders(5)), partition_by=['ordered_day'], mode='append')                       # 7\nDeltaTable(PATH).optimize.compact()                                                         # 8\nDeltaTable(PATH).delete(\"ordered_day = '2026-03-03'\")                                       # 9\nlast = DeltaTable(PATH).version()\nprint('history: %d versions | %s' % (last + 1, ', '.join('%d %s' % (v, operation(v)) for v in range(last + 1))))\nprint('history: the checkpoint is at version %s' % ', '.join(str(int(p.name.split('.')[0])) for p in sorted(LOG.glob('*.checkpoint.parquet'))))\n\n# 2. The files of every version, from the log, and from delta-rs.\ndifferences = 0\nfor v in range(last + 1):\n    live, start = replay(PATH, v)\n    theirs = {u.split(PATH + '/')[-1] for u in DeltaTable(PATH, version=v).file_uris()}\n    rows_by_stats = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    same = set(live) == theirs and rows_by_stats == rows(DeltaTable(PATH, version=v))\n    differences += 0 if same else 1\n    print('version %d | %s | %d live files | %d rows by the statistics | replay started at %s | %s' % (\n        v, operation(v), len(live), rows_by_stats, 'the first commit' if start < 0 else 'the checkpoint of version %d' % start, 'same as delta-rs' if same else 'DIFFERENT from delta-rs'))\nprint('replay: %d versions compared, %d differences' % (last + 1, differences))\n\n# 3. What the replay needs. A checkpoint file holds the live files, and the commits after it hold the rest.\ncp = pq.read_table(LOG / ('%020d.checkpoint.parquet' % 5))\nprint('checkpoint: version 5 holds %d add actions, %d metaData, %d protocol' % tuple(len([x for x in cp.column(c).to_pylist() if x is not None]) for c in ('add', 'metaData', 'protocol')))\nprint('checkpoint: the log files 0 to 5 were %s' % ('still there' if all((LOG / ('%020d.json' % v)).exists() for v in range(6)) else 'deleted'))\n",
  "shop.py": "\"\"\"Brewline orders for the table format course. They are made up by fixed rules and use no random numbers, so every run writes the same rows.\n\nSeven days from 2026-03-01 (UTC), 50 orders a day, order ids 1 to 350, 12 stores and 25 customers.\n\"\"\"\nimport datetime\n\nimport pyarrow as pa\n\nDAY1 = datetime.datetime(2026, 3, 1, tzinfo=datetime.timezone.utc)\nPER_DAY = 50\nSTORES = 12\nCUSTOMERS = 25\n\nSCHEMA = pa.schema([\n    pa.field('order_id', pa.int64(), nullable=False),\n    pa.field('customer_id', pa.int64()),\n    pa.field('store_id', pa.int64()),\n    pa.field('ordered_at', pa.timestamp('us', tz='UTC')),\n    pa.field('status', pa.string()),\n    pa.field('total_cents', pa.int64()),\n])\n\n\ndef orders(day, first=None, count=PER_DAY):\n    \"\"\"The orders of one day (1 to 7). The ids of day d start at (d - 1) * 50 + 1, unless `first` says where to start.\"\"\"\n    first = (day - 1) * PER_DAY + 1 if first is None else first\n    ids = list(range(first, first + count))\n    start = DAY1 + datetime.timedelta(days=day - 1)\n    return pa.table({\n        'order_id': ids,\n        'customer_id': [1 + (i * 13) % CUSTOMERS for i in ids],\n        'store_id': [1 + (i * 7) % STORES for i in ids],\n        'ordered_at': [start + datetime.timedelta(minutes=(i * 7) % 1440) for i in ids],\n        'status': ['PLACED'] * len(ids),\n        'total_cents': [900 + (i % 5) * 350 for i in ids],\n    }, schema=SCHEMA)\n\n\ndef with_day(table):\n    \"\"\"The same rows with a date column, ordered_day. Delta partitions by a real column, so the writer has to add it.\"\"\"\n    days = [t.date() for t in table.column('ordered_at').to_pylist()]\n    return table.append_column('ordered_day', pa.array(days, pa.date32()))\n\n\ndef with_status(table, ids, status):\n    \"\"\"The same rows, with a new status for the orders in `ids`.\"\"\"\n    rows = table.to_pylist()\n    for row in rows:\n        if row['order_id'] in ids:\n            row['status'] = status\n    return pa.Table.from_pylist(rows, schema=table.schema)\n"
 },
 "meta": {
  "deltalake": "1.7.0",
  "duckdb": "2.0.1",
  "fastavro": "1.14.0",
  "note": "Recorded by table-formats/verify/capture_tf.py. No object store, catalog service, Spark, Trino, Flink, warehouse or cloud service was used.",
  "pyarrow": "26.0.1",
  "pyiceberg": "0.12.0",
  "pyiceberg_core": "0.10.1",
  "python": "3.13.18",
  "recorded_on": "2026-12-18",
  "sqlalchemy": "2.1.10"
 },
 "tables": {
  "adopt.listed": {
   "cols": [
    "file",
    "records"
   ],
   "rows": [
    [
     "lake/plain/day=2026-03-01/part-0.parquet",
     50
    ],
    [
     "lake/plain/day=2026-03-02/part-0.parquet",
     50
    ],
    [
     "lake/plain/day=2026-03-03/part-0.parquet",
     50
    ]
   ]
  },
  "delta_evolve.columns": {
   "cols": [
    "step",
    "columns"
   ],
   "rows": [
    [
     "start",
     "order_id, customer_id, store_id, ordered_at, status, total_cents, ordered_day"
    ],
    [
     "merge schema",
     "order_id, customer_id, store_id, ordered_at, status, total_cents, ordered_day, channel"
    ]
   ]
  },
  "delta_race.files": {
   "cols": [
    "step",
    "live",
    "removed",
    "never"
   ],
   "rows": [
    [
     "deletes in different files",
     5,
     2,
     0
    ],
    [
     "deletes in the same file",
     5,
     3,
     1
    ],
    [
     "updates",
     6,
     5,
     2
    ],
    [
     "vacuum",
     7,
     6,
     2
    ],
    [
     "after vacuum",
     7,
     0,
     2
    ]
   ]
  },
  "delta_rows.changes": {
   "cols": [
    "version",
    "type",
    "order",
    "status"
   ],
   "rows": [
    [
     1,
     "update_postimage",
     1,
     "SHIPPED"
    ],
    [
     1,
     "update_postimage",
     2,
     "SHIPPED"
    ],
    [
     1,
     "update_postimage",
     3,
     "SHIPPED"
    ],
    [
     1,
     "update_preimage",
     1,
     "PLACED"
    ],
    [
     1,
     "update_preimage",
     2,
     "PLACED"
    ],
    [
     1,
     "update_preimage",
     3,
     "PLACED"
    ],
    [
     2,
     "delete",
     10,
     "PLACED"
    ]
   ]
  },
  "delta_tour.columns": {
   "cols": [
    "name",
    "type",
    "nullable"
   ],
   "rows": [
    [
     "order_id",
     "long",
     false
    ],
    [
     "customer_id",
     "long",
     true
    ],
    [
     "store_id",
     "long",
     true
    ],
    [
     "ordered_at",
     "timestamp",
     true
    ],
    [
     "status",
     "string",
     true
    ],
    [
     "total_cents",
     "long",
     true
    ],
    [
     "ordered_day",
     "date",
     true
    ]
   ]
  },
  "delta_tour.commits": {
   "cols": [
    "file",
    "operation",
    "actions",
    "rows"
   ],
   "rows": [
    [
     "00000000000000000000.json",
     "WRITE",
     "commitInfo, protocol, metaData, add",
     50
    ],
    [
     "00000000000000000001.json",
     "WRITE",
     "commitInfo, add",
     50
    ],
    [
     "00000000000000000002.json",
     "WRITE",
     "commitInfo, add",
     50
    ]
   ]
  },
  "delta_tour.files": {
   "cols": [
    "file",
    "records",
    "bytes",
    "order_min",
    "order_max",
    "customer_min",
    "customer_max",
    "store_min",
    "store_max",
    "at_min",
    "at_max"
   ],
   "rows": [
    [
     "ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet",
     50,
     2919,
     1,
     50,
     1,
     25,
     1,
     12,
     "2026-03-01 00:07",
     "2026-03-01 05:50"
    ],
    [
     "ordered_day=2026-03-02/part-00000-u2-c000.snappy.parquet",
     50,
     2918,
     51,
     100,
     1,
     25,
     1,
     12,
     "2026-03-02 05:57",
     "2026-03-02 11:40"
    ],
    [
     "ordered_day=2026-03-03/part-00000-u3-c000.snappy.parquet",
     50,
     2920,
     101,
     150,
     1,
     25,
     1,
     12,
     "2026-03-03 11:47",
     "2026-03-03 17:30"
    ]
   ]
  },
  "delta_tour.plan": {
   "cols": [
    "filter",
    "read",
    "total"
   ],
   "rows": [
    [
     "ordered_at on 2026-03-02",
     1,
     3
    ],
    [
     "ordered_day = 2026-03-02",
     1,
     3
    ],
    [
     "order_id = 75",
     1,
     3
    ],
    [
     "customer_id = 7",
     3,
     3
    ]
   ]
  },
  "ice_evolve.columns": {
   "cols": [
    "step",
    "columns"
   ],
   "rows": [
    [
     "start",
     "1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 total_cents"
    ],
    [
     "add column",
     "1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 total_cents, 7 channel"
    ],
    [
     "rename",
     "1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 amount_cents, 7 channel"
    ],
    [
     "drop and add",
     "1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 amount_cents, 8 channel"
    ]
   ]
  },
  "ice_evolve.plan": {
   "cols": [
    "filter",
    "read",
    "total",
    "spec0_read",
    "spec0_total",
    "spec1_read",
    "spec1_total"
   ],
   "rows": [
    [
     "store_id = 3",
     6,
     12,
     4,
     4,
     2,
     8
    ],
    [
     "customer_id = 7",
     12,
     12,
     4,
     4,
     8,
     8
    ]
   ]
  },
  "ice_evolve.specs": {
   "cols": [
    "spec",
    "fields"
   ],
   "rows": [
    [
     0,
     "day(ordered_at)"
    ],
    [
     1,
     "day(ordered_at), bucket[4](store_id)"
    ]
   ]
  },
  "ice_rows.entries": {
   "cols": [
    "status",
    "day",
    "records"
   ],
   "rows": [
    [
     "ADDED",
     "2026-03-01",
     49
    ],
    [
     "DELETED",
     "2026-03-01",
     50
    ],
    [
     "ADDED",
     "2026-03-02",
     50
    ],
    [
     "ADDED",
     "2026-03-03",
     50
    ]
   ]
  },
  "ice_tour.bounds": {
   "cols": [
    "day",
    "order_min",
    "order_max",
    "customer_min",
    "customer_max",
    "store_min",
    "store_max",
    "at_min",
    "at_max"
   ],
   "rows": [
    [
     "2026-03-01",
     1,
     50,
     1,
     25,
     1,
     12,
     "2026-03-01 00:07",
     "2026-03-01 05:50"
    ],
    [
     "2026-03-02",
     51,
     100,
     1,
     25,
     1,
     12,
     "2026-03-02 05:57",
     "2026-03-02 11:40"
    ],
    [
     "2026-03-03",
     101,
     150,
     1,
     25,
     1,
     12,
     "2026-03-03 11:47",
     "2026-03-03 17:30"
    ]
   ]
  },
  "ice_tour.columns": {
   "cols": [
    "id",
    "name",
    "type",
    "required"
   ],
   "rows": [
    [
     1,
     "order_id",
     "long",
     true
    ],
    [
     2,
     "customer_id",
     "long",
     false
    ],
    [
     3,
     "store_id",
     "long",
     false
    ],
    [
     4,
     "ordered_at",
     "timestamptz",
     false
    ],
    [
     5,
     "status",
     "string",
     false
    ],
    [
     6,
     "total_cents",
     "long",
     false
    ]
   ]
  },
  "ice_tour.manifests": {
   "cols": [
    "manifest",
    "snapshot",
    "files",
    "rows",
    "first_day",
    "last_day"
   ],
   "rows": [
    [
     "metadata/u5-m0.avro",
     "s3",
     1,
     50,
     "2026-03-03",
     "2026-03-03"
    ],
    [
     "metadata/u4-m0.avro",
     "s2",
     1,
     50,
     "2026-03-02",
     "2026-03-02"
    ],
    [
     "metadata/u3-m0.avro",
     "s1",
     1,
     50,
     "2026-03-01",
     "2026-03-01"
    ]
   ]
  },
  "ice_tour.plan": {
   "cols": [
    "filter",
    "read",
    "total"
   ],
   "rows": [
    [
     "ordered_at on 2026-03-02",
     1,
     3
    ],
    [
     "order_id = 75",
     1,
     3
    ],
    [
     "customer_id = 7",
     3,
     3
    ]
   ]
  },
  "ice_tour.snapshots": {
   "cols": [
    "sequence",
    "operation",
    "files",
    "records",
    "total",
    "manifest_list"
   ],
   "rows": [
    [
     1,
     "append",
     1,
     50,
     50,
     "metadata/snap-s1-0-u3.avro"
    ],
    [
     2,
     "append",
     1,
     50,
     100,
     "metadata/snap-s2-0-u4.avro"
    ],
    [
     3,
     "append",
     1,
     50,
     150,
     "metadata/snap-s3-0-u5.avro"
    ]
   ]
  },
  "ice_tour.specs": {
   "cols": [
    "spec",
    "fields"
   ],
   "rows": [
    [
     0,
     "day(ordered_at) as ordered_day"
    ]
   ]
  },
  "replay.files": {
   "cols": [
    "label",
    "path",
    "day",
    "records",
    "order_min",
    "order_max"
   ],
   "rows": [
    [
     "f1",
     "ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet",
     "2026-03-01",
     50,
     1,
     50
    ],
    [
     "f2",
     "ordered_day=2026-03-02/part-00000-u2-c000.snappy.parquet",
     "2026-03-02",
     50,
     51,
     100
    ],
    [
     "f3",
     "ordered_day=2026-03-03/part-00000-u3-c000.snappy.parquet",
     "2026-03-03",
     50,
     101,
     150
    ],
    [
     "f4",
     "ordered_day=2026-03-01/part-00000-u4-c000.snappy.parquet",
     "2026-03-01",
     49,
     1,
     50
    ],
    [
     "f5",
     "ordered_day=2026-03-01/part-00000-u5-c000.snappy.parquet",
     "2026-03-01",
     49,
     1,
     50
    ],
    [
     "f6",
     "ordered_day=2026-03-01/part-00000-u6-c000.snappy.parquet",
     "2026-03-01",
     50,
     1,
     50
    ],
    [
     "f7",
     "ordered_day=2026-03-04/part-00000-u7-c000.snappy.parquet",
     "2026-03-04",
     5,
     151,
     155
    ],
    [
     "f8",
     "ordered_day=2026-03-01/part-00000-u8-c000.snappy.parquet",
     "2026-03-01",
     5,
     900,
     904
    ],
    [
     "f9",
     "ordered_day=2026-03-05/part-00000-u9-c000.snappy.parquet",
     "2026-03-05",
     50,
     201,
     250
    ],
    [
     "f10",
     "ordered_day=2026-03-01/part-00000-u10-c000.zstd.parquet",
     "2026-03-01",
     55,
     1,
     904
    ]
   ]
  },
  "replay.versions": {
   "cols": [
    "version",
    "operation",
    "adds",
    "removes",
    "live",
    "rows"
   ],
   "rows": [
    [
     0,
     "WRITE",
     [
      "f1"
     ],
     [],
     [
      "f1"
     ],
     50
    ],
    [
     1,
     "WRITE",
     [
      "f2"
     ],
     [],
     [
      "f1",
      "f2"
     ],
     100
    ],
    [
     2,
     "WRITE",
     [
      "f3"
     ],
     [],
     [
      "f1",
      "f2",
      "f3"
     ],
     150
    ],
    [
     3,
     "DELETE",
     [
      "f4"
     ],
     [
      "f1"
     ],
     [
      "f2",
      "f3",
      "f4"
     ],
     149
    ],
    [
     4,
     "UPDATE",
     [
      "f5"
     ],
     [
      "f4"
     ],
     [
      "f2",
      "f3",
      "f5"
     ],
     149
    ],
    [
     5,
     "MERGE",
     [
      "f6",
      "f7"
     ],
     [
      "f5"
     ],
     [
      "f2",
      "f3",
      "f6",
      "f7"
     ],
     155
    ],
    [
     6,
     "WRITE",
     [
      "f8"
     ],
     [],
     [
      "f2",
      "f3",
      "f6",
      "f7",
      "f8"
     ],
     160
    ],
    [
     7,
     "WRITE",
     [
      "f9"
     ],
     [],
     [
      "f2",
      "f3",
      "f6",
      "f7",
      "f8",
      "f9"
     ],
     210
    ],
    [
     8,
     "OPTIMIZE",
     [
      "f10"
     ],
     [
      "f6",
      "f8"
     ],
     [
      "f2",
      "f3",
      "f7",
      "f9",
      "f10"
     ],
     210
    ],
    [
     9,
     "DELETE",
     [],
     [
      "f3"
     ],
     [
      "f2",
      "f7",
      "f9",
      "f10"
     ],
     160
    ]
   ]
  },
  "shop.head": {
   "cols": [
    "order_id",
    "customer_id",
    "store_id",
    "ordered_at",
    "status",
    "total_cents"
   ],
   "rows": [
    [
     1,
     14,
     8,
     "2026-03-01 00:07",
     "PLACED",
     1250
    ],
    [
     2,
     2,
     3,
     "2026-03-01 00:14",
     "PLACED",
     1600
    ],
    [
     3,
     15,
     10,
     "2026-03-01 00:21",
     "PLACED",
     1950
    ],
    [
     4,
     3,
     5,
     "2026-03-01 00:28",
     "PLACED",
     2300
    ],
    [
     5,
     16,
     12,
     "2026-03-01 00:35",
     "PLACED",
     900
    ],
    [
     6,
     4,
     7,
     "2026-03-01 00:42",
     "PLACED",
     1250
    ]
   ]
  }
 },
 "text": {
  "adopt.run": "python adopt.py\nplain: 3 files, 8564 bytes | no log, no metadata\ndelta: version 0 | operation CONVERT | 3 live files | 150 rows\ndelta: the Parquet files are byte for byte the same as before\ndelta: the log has 1 file\ndelta: the add actions list relative paths\ndelta: the add actions hold statistics from the footers\ndelta: order_id = 75 opens 1 of 3 files\niceberg: 1 snapshot | operation append | added data files 3 | 150 rows\niceberg: the table folder holds 0 data files of its own\niceberg: the plain files are byte for byte the same as before\niceberg: the manifest lists lake/plain/day=2026-03-01/part-0.parquet | 50 records\niceberg: the manifest lists lake/plain/day=2026-03-02/part-0.parquet | 50 records\niceberg: the manifest lists lake/plain/day=2026-03-03/part-0.parquet | 50 records\niceberg: the manifest lists full paths\niceberg: order_id = 75 opens 1 of 3 files\niceberg: the plain files hold no column ids | the table added a name mapping with 6 entries\nstray: the converted folder holds 4 Parquet files and the log lists 3 | the Delta table reads 150 rows\nstray: the plain folder holds 4 Parquet files and the Iceberg table lists 3 | the Iceberg table reads 150 rows\nstray: add_files for the new file | 2 snapshots | the table lists 4 files | 200 rows\ndelete: the Iceberg table does not read | FileNotFoundError: a data file in lake/plain is gone\nmove: the Delta table reads 150 rows from its new folder\nmove: the Iceberg table does not load | FileNotFoundError: [Errno 2] Failed to open local file 'lake/iceberg/warehouse/sales/orders/metadata/00003-u1.metadata.json'.\nmove: the catalog still points to lake/iceberg/warehouse/sales/orders\nedit: the catalog row now names the new folder | the table loads\nedit: the read fails | FileNotFoundError: a file in lake/iceberg is gone",
  "delta.evolve.log3": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"WRITE\",\n      \"operationParameters\": {\n        \"mode\": \"Append\",\n        \"partitionBy\": \"[\\\"ordered_day\\\"]\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 1,\n        \"num_added_rows\": 50,\n        \"num_partitions\": 0,\n        \"num_removed_files\": 0,\n        \"num_retries\": 0\n      },\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u1\"\n    }\n  },\n  {\n    \"metaData\": {\n      \"id\": \"u2\",\n      \"name\": null,\n      \"description\": null,\n      \"format\": {\n        \"options\": {},\n        \"provider\": \"parquet\"\n      },\n      \"schemaString\": {\n        \"fields\": [\n          {\n            \"metadata\": {},\n            \"name\": \"order_id\",\n            \"nullable\": false,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"customer_id\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"store_id\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"ordered_at\",\n            \"nullable\": true,\n            \"type\": \"timestamp\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"status\",\n            \"nullable\": true,\n            \"type\": \"string\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"total_cents\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"ordered_day\",\n            \"nullable\": true,\n            \"type\": \"date\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"channel\",\n            \"nullable\": true,\n            \"type\": \"string\"\n          }\n        ],\n        \"type\": \"struct\"\n      },\n      \"partitionColumns\": [\n        \"ordered_day\"\n      ],\n      \"createdTime\": <ms>,\n      \"configuration\": {}\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-04/part-00000-u3-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-04\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 50,\n        \"minValues\": {\n          \"channel\": \"app\",\n          \"customer_id\": 1,\n          \"order_id\": 151,\n          \"ordered_at\": \"2026-03-04T17:37:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"channel\": \"counter\",\n          \"customer_id\": 25,\n          \"order_id\": 200,\n          \"ordered_at\": \"2026-03-04T23:20:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"channel\": 0,\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  }\n]",
  "delta.evolve.run": "python delta_evolve.py\nstart: version 2 | 150 rows | columns order_id, customer_id, store_id, ordered_at, status, total_cents, ordered_day | protocol reader 1, writer 2\nenforce: an extra column | SchemaMismatchError: Cannot cast schema, number of fields does not match: 8 vs 7\nenforce: total_cents as text that is no number | DeltaError: Generic DeltaTable error: Arrow error: Cast error: Cannot cast string 'n/a' to value of Int64 type\nenforce: the table is still at version 2 with 150 rows\nmerge schema: version 3 | actions 1 metaData, 1 add\nmerge schema: columns order_id, customer_id, store_id, ordered_at, status, total_cents, ordered_day, channel\nmerge schema: 200 rows | channel is null in 150 and filled in 50\nmerge schema: the 3 files of versions 0 to 2 are all still live and untouched\nconstraint: version 4 | protocol reader 1, writer 2 before and reader 1, writer 3 after\nconstraint: a batch with one total of 0 | DeltaError: Generic DeltaTable error: External error: Invalid data found: 1 rows failed validation check.\nconstraint: the table is still at version 4 with 200 rows\nrepartition: version 5 | partitioned by store_id | 1 metaData, 12 add, 4 remove\nrepartition: 4 files before and 12 files after | the table has 200 rows\nrepartition: version 4 still reads 200 rows, because its files were not deleted | 16 data files are on disk",
  "delta.health.run": "python delta_health.py\nstream: 60 appends | 60 data files | 60 versions | 300 rows\nstream: a data file holds 5 rows | together the files hold 132194 bytes\nstream: a query for the orders of one day opens 20 of 60 files\nstream: on disk 60 data files, 60 log files, 0 checkpoint files\ncheckpoint: version 59 | 60 add, 0 remove, 1 metaData, 1 protocol | the file is about 43 KB\ncheckpoint: _last_checkpoint says 59\ncheckpoint: on disk 60 data files, 60 log files, 1 checkpoint files\ncompact: version 60 | OPTIMIZE | 60 files removed, 3 added | the table has 3 data files in the log and 300 rows\ncompact: dataChange is [False] in all 60 remove actions, so a streaming reader does not see the compaction as new data\ncompact: a query for one day opens 1 of 3 files\ncompact: time travel to version 59 still reads 300 rows\ncompact: a second checkpoint at version 60 | 3 add, 60 remove, 1 metaData, 1 protocol | the file is about 23 KB\ncompact: on disk 63 data files, 61 log files, 2 checkpoint files\nvacuum: a dry run lists 0 files | the retention time is 168 hours\nvacuum: retention of 0 hours | DeltaError: Generic error: Invalid retention period, minimum retention for vacuum is configured to be greater than 168 hours, got 0 hours\nvacuum: with the check switched off, a dry run lists 60 files\nvacuum: 60 files deleted | the log got the commits VACUUM START and VACUUM END\nvacuum: on disk 3 data files, 63 log files, 2 checkpoint files\nvacuum: the table reads 300 rows | a query for one day opens 1 of 3 files\nvacuum: time travel to version 59 fails | FileNotFoundError\nerase: customer 7 had 12 orders | DELETE | files removed 3, added 3 | rows deleted 12, copied 288\nerase: the table reads 288 rows\nerase: time travel to version 62 reads 300 rows\nerase: a plain read of the Parquet files finds 12 orders of customer 7 in 3 files\nerase before vacuum: on disk 6 data files, 64 log files, 2 checkpoint files\nerase: after vacuum a plain read of the files finds 0 orders of customer 7 | the table reads 288 rows\nerase: time travel to version 62 fails | FileNotFoundError\nerase: on disk 3 data files, 66 log files, 2 checkpoint files",
  "delta.health.vacuum_log": "00000000000000000063.json: {\"operation\": \"DELETE\", \"operationParameters\": {\"predicate\": \"customer_id = 7\"}, \"operationMetrics\": {\"num_added_files\": 3, \"num_copied_rows\": 288, \"num_deleted_rows\": 12, \"num_removed_files\": 3}}\n00000000000000000064.json: {\"operation\": \"VACUUM START\", \"operationParameters\": {\"defaultRetentionMillis\": \"604800000\", \"retentionCheckEnabled\": \"false\", \"specifiedRetentionMillis\": \"0\"}, \"operationMetrics\": {\"numFilesToDelete\": 63}}\n00000000000000000065.json: {\"operation\": \"VACUUM END\", \"operationParameters\": {\"status\": \"COMPLETED\"}, \"operationMetrics\": {\"numDeletedFiles\": 63, \"numVacuumedDirectories\": 0}}",
  "delta.race.run": "python delta_race.py\nappends: both writers loaded version 2 and appended 50 orders | the table is at version 4 and has 250 rows\nappends: the log has the commits 3 WRITE, 4 WRITE\ndeletes in different files: orders 5 and 75 | the second delete was accepted\ndeletes in different files: order 5 is gone and order 75 is gone | the table has 248 rows at version 6\ndeletes in different files: data files on disk | 5 in the current version, 2 removed by a commit, 0 listed by no commit\ndeletes in the same file: orders 6 and 7 | the second delete failed | CommitFailedError: Failed to commit transaction: Commit failed: a concurrent transactions added new data.\ndeletes in the same file: order 6 is gone and order 7 is still there | the table has 247 rows at version 7\ndeletes in the same file: data files on disk | 5 in the current version, 3 removed by a commit, 1 listed by no commit\ndelete and append: the delete was accepted\nupdates: the second update failed | CommitFailedError: Failed to commit transaction: Commit failed: a concurrent transactions added new data.\nupdates: data files on disk | 6 in the current version, 5 removed by a commit, 2 listed by no commit\nretry: after a reload the update works | version 11 | 9 DELETE, 10 UPDATE, 11 UPDATE\nreader: it read 251 rows before the commit and 251 rows after it | a new reader reads 271 rows\nvacuum: data files on disk | 7 in the current version, 6 removed by a commit, 2 listed by no commit\nvacuum: a vacuum with a retention time of 0 hours would delete 6 files\nvacuum: data files on disk | 7 in the current version, 0 removed by a commit, 2 listed by no commit\nvacuum: the table still reads 271 rows\nstale handle: 3 tries on the same table object | 3 failed with the same message | it is at version 14, the log is at version 15\nstale handle: the refused tries left 3 more files that no commit lists\nstale handle: after a reload the update works | version 16",
  "delta.rows.cdf_tree": "_delta_log/00000000000000000000.json\n_delta_log/00000000000000000001.json\n_delta_log/00000000000000000002.json",
  "delta.rows.log3": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"DELETE\",\n      \"operationParameters\": {\n        \"predicate\": \"order_id = 5\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 1,\n        \"num_copied_rows\": 49,\n        \"num_deleted_rows\": 1,\n        \"num_removed_files\": 1\n      },\n      \"readVersion\": 2,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u1\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u2-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 49,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 50,\n          \"ordered_at\": \"2026-03-01T05:50:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u3-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": true,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "delta.rows.log5": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"MERGE\",\n      \"operationParameters\": {\n        \"matchedPredicates\": \"[{\\\"actionType\\\":\\\"update\\\"}]\",\n        \"mergePredicate\": \"t.order_id = s.order_id AND t.ordered_day = s.ordered_day\",\n        \"notMatchedBySourcePredicates\": \"[]\",\n        \"notMatchedPredicates\": \"[{\\\"actionType\\\":\\\"insert\\\"}]\"\n      },\n      \"operationMetrics\": {\n        \"num_output_rows\": 55,\n        \"num_source_rows\": 15,\n        \"num_target_files_added\": 2,\n        \"num_target_files_removed\": 1,\n        \"num_target_files_scanned\": 3,\n        \"num_target_files_skipped_during_scan\": 0,\n        \"num_target_rows_copied\": 40,\n        \"num_target_rows_deleted\": 0,\n        \"num_target_rows_inserted\": 6,\n        \"num_target_rows_updated\": 9\n      },\n      \"readVersion\": 4,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u4\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u5-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 50,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 50,\n          \"ordered_at\": \"2026-03-01T05:50:00Z\",\n          \"status\": \"SHIPPED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-04/part-00000-u6-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-04\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 5,\n        \"minValues\": {\n          \"customer_id\": 2,\n          \"order_id\": 151,\n          \"ordered_at\": \"2026-03-04T17:37:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 2,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 16,\n          \"order_id\": 155,\n          \"ordered_at\": \"2026-03-04T18:05:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 11,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u7-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": true,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "delta.rows.log7": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"DELETE\",\n      \"operationParameters\": {\n        \"predicate\": \"ordered_day = '2026-03-03'::date\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 0,\n        \"num_copied_rows\": 0,\n        \"num_deleted_rows\": 50,\n        \"num_removed_files\": 1\n      },\n      \"readVersion\": 6,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u8\"\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-03/part-00000-u9-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": true,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-03\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "delta.rows.run": "python delta_rows.py\ntime travel: version 0 holds 50 rows\ntime travel: version 1 holds 100 rows\ntime travel: version 2 holds 150 rows\ndelete: order 5 | 149 rows now\ndelete: version 3 | DELETE | removes 1 files, adds 1 files | copied rows 49, deleted rows 1\ndelete: a remove action holds dataChange, deletionTimestamp, extendedFileMetadata, partitionValues, path, size\ndelete: the file added holds 49 records\nupdate: orders 1 to 10 are SHIPPED | 9 of them are in the table\nupdate: version 4 | UPDATE | removes 1 files, adds 1 files | copied rows 40, updated rows 9\nmerge: 15 rows in | updated 9 | inserted 6 | the table has 155 rows\nmerge: one call made 1 version | MERGE\nmerge: order 5 is back in the table\nrestore: version 6 | the table has 149 rows, order 5 is gone | the log has 7 versions\nrestore: RESTORE\nincremental: the commits after version 0 up to version 2 added 2 files with 100 rows\ndrop day: 99 rows now | version 7 | DELETE | removes 1 files, adds 0 files | copied rows 0, deleted rows 50\ndrop day: the data file is still on disk\nfeed: 17 changes in 3 versions\nchange: version 1 | update_postimage | order 1 | SHIPPED\nchange: version 1 | update_postimage | order 2 | SHIPPED\nchange: version 1 | update_postimage | order 3 | SHIPPED\nchange: version 1 | update_preimage | order 1 | PLACED\nchange: version 1 | update_preimage | order 2 | PLACED\nchange: version 1 | update_preimage | order 3 | PLACED\nchange: version 2 | delete | order 10 | PLACED\nfeed: the first 10 changes are the inserts of version 0\nfeed: 2 files are in the change folder",
  "delta.tour.log0": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"WRITE\",\n      \"operationParameters\": {\n        \"mode\": \"Append\",\n        \"partitionBy\": \"[\\\"ordered_day\\\"]\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 1,\n        \"num_added_rows\": 50,\n        \"num_partitions\": 0,\n        \"num_removed_files\": 0,\n        \"num_retries\": 0\n      },\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u4\"\n    }\n  },\n  {\n    \"protocol\": {\n      \"minReaderVersion\": 1,\n      \"minWriterVersion\": 2\n    }\n  },\n  {\n    \"metaData\": {\n      \"id\": \"u5\",\n      \"name\": null,\n      \"description\": null,\n      \"format\": {\n        \"options\": {},\n        \"provider\": \"parquet\"\n      },\n      \"schemaString\": {\n        \"fields\": [\n          {\n            \"metadata\": {},\n            \"name\": \"order_id\",\n            \"nullable\": false,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"customer_id\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"store_id\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"ordered_at\",\n            \"nullable\": true,\n            \"type\": \"timestamp\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"status\",\n            \"nullable\": true,\n            \"type\": \"string\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"total_cents\",\n            \"nullable\": true,\n            \"type\": \"long\"\n          },\n          {\n            \"metadata\": {},\n            \"name\": \"ordered_day\",\n            \"nullable\": true,\n            \"type\": \"date\"\n          }\n        ],\n        \"type\": \"struct\"\n      },\n      \"partitionColumns\": [\n        \"ordered_day\"\n      ],\n      \"createdTime\": <ms>,\n      \"configuration\": {}\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 50,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 50,\n          \"ordered_at\": \"2026-03-01T05:50:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  }\n]",
  "delta.tour.log0_raw": "{\"commitInfo\":{\"timestamp\":<ms>,\"operation\":\"WRITE\",\"operationParameters\":{\"mode\":\"Append\",\"partitionBy\":\"[\\\"ordered_day\\\"]\"},\"operationMetrics\":{\"num_added_files\":1,\"num_added_rows\":50,\"num_partitions\":0,\"num_removed_files\":0,\"num_retries\":0},\"engineInfo\":\"delta-rs:py-1.7.0\",\"clientVersion\":\"delta-rs.py-1.7.0\",\"txnId\":\"u4\"}}\n{\"protocol\":{\"minReaderVersion\":1,\"minWriterVersion\":2}}\n{\"metaData\":{\"id\":\"u5\",\"name\":null,\"description\":null,\"format\":{\"options\":{},\"provider\":\"parquet\"},\"schemaString\":\"{\\\"fields\\\":[{\\\"metadata\\\":{},\\\"name\\\":\\\"order_id\\\",\\\"nullable\\\":false,\\\"type\\\":\\\"long\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"customer_id\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"long\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"store_id\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"long\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"ordered_at\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"timestamp\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"status\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"string\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"total_cents\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"long\\\"},{\\\"metadata\\\":{},\\\"name\\\":\\\"ordered_day\\\",\\\"nullable\\\":true,\\\"type\\\":\\\"date\\\"}],\\\"type\\\":\\\"struct\\\"}\",\"partitionColumns\":[\"ordered_day\"],\"createdTime\":<ms>,\"configuration\":{}}}\n{\"add\":{\"path\":\"ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet\",\"partitionValues\":{\"ordered_day\":\"2026-03-01\"},\"size\":\"<bytes>\",\"modificationTime\":<ms>,\"dataChange\":true,\"stats\":\"{\\\"numRecords\\\":50,\\\"minValues\\\":{\\\"customer_id\\\":1,\\\"order_id\\\":1,\\\"ordered_at\\\":\\\"2026-03-01T00:07:00Z\\\",\\\"status\\\":\\\"PLACED\\\",\\\"store_id\\\":1,\\\"total_cents\\\":900},\\\"maxValues\\\":{\\\"customer_id\\\":25,\\\"order_id\\\":50,\\\"ordered_at\\\":\\\"2026-03-01T05:50:00Z\\\",\\\"status\\\":\\\"PLACED\\\",\\\"store_id\\\":12,\\\"total_cents\\\":2300},\\\"nullCount\\\":{\\\"customer_id\\\":0,\\\"order_id\\\":0,\\\"ordered_at\\\":0,\\\"status\\\":0,\\\"store_id\\\":0,\\\"total_cents\\\":0}}\",\"baseRowId\":null,\"clusteringProvider\":null,\"defaultRowCommitVersion\":null,\"tags\":null}}",
  "delta.tour.log1": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"WRITE\",\n      \"operationParameters\": {\n        \"mode\": \"Append\",\n        \"partitionBy\": \"[\\\"ordered_day\\\"]\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 1,\n        \"num_added_rows\": 50,\n        \"num_partitions\": 0,\n        \"num_removed_files\": 0,\n        \"num_retries\": 0\n      },\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u6\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-02/part-00000-u2-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-02\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 50,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 51,\n          \"ordered_at\": \"2026-03-02T05:57:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 100,\n          \"ordered_at\": \"2026-03-02T11:40:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  }\n]",
  "delta.tour.run": "python delta_tour.py\ndisk: 3 data files in 3 folders\ndisk: 3 log files, one for each commit, numbered from 0\ndisk: the data files hold 8757 bytes\ncommit: 00000000000000000000.json | WRITE | commitInfo, protocol, metaData, add | 50 rows added\ncommit: 00000000000000000001.json | WRITE | commitInfo, add | 50 rows added\ncommit: 00000000000000000002.json | WRITE | commitInfo, add | 50 rows added\nprotocol: readers need version 1, writers need version 2\ncolumn: order_id | long | required\ncolumn: customer_id | long | nullable\ncolumn: store_id | long | nullable\ncolumn: ordered_at | timestamp | nullable\ncolumn: status | string | nullable\ncolumn: total_cents | long | nullable\ncolumn: ordered_day | date | nullable\npartition columns: ordered_day\nreplay: 3 log files give 3 live files and 150 rows\nreplay: delta-rs lists 3 files at version 2\nfile: ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet | 50 records | 2919 bytes | order_id from 1 to 50 | customer_id from 1 to 25 | store_id from 1 to 12 | ordered_at from 2026-03-01 00:07 to 2026-03-01 05:50\nfile: ordered_day=2026-03-02/part-00000-u2-c000.snappy.parquet | 50 records | 2918 bytes | order_id from 51 to 100 | customer_id from 1 to 25 | store_id from 1 to 12 | ordered_at from 2026-03-02 05:57 to 2026-03-02 11:40\nfile: ordered_day=2026-03-03/part-00000-u3-c000.snappy.parquet | 50 records | 2920 bytes | order_id from 101 to 150 | customer_id from 1 to 25 | store_id from 1 to 12 | ordered_at from 2026-03-03 11:47 to 2026-03-03 17:30\nplan: ordered_at on 2026-03-02 | 1 of 3 files\nplan: ordered_day = 2026-03-02 | 1 of 3 files\nplan: order_id = 75 | 1 of 3 files\nplan: customer_id = 7 | 3 of 3 files",
  "delta.tour.tree": "_delta_log/00000000000000000000.json\n_delta_log/00000000000000000001.json\n_delta_log/00000000000000000002.json\nordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet\nordered_day=2026-03-02/part-00000-u2-c000.snappy.parquet\nordered_day=2026-03-03/part-00000-u3-c000.snappy.parquet",
  "ice.evolve.run": "python iceberg_evolve.py\nstart: schema 0 | columns 1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 total_cents\nadd column: schema 1 | columns 1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 total_cents, 7 channel\nadd column: 150 rows read, channel is null in 150 of them, and the data files are the same 3 files\nrename: columns 1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 amount_cents, 7 channel\nrename: the sum of amount_cents over the old files is 240000, and the data files are the same files\nrename: the file of day 1 still calls field id 6 total_cents, and the table schema calls it amount_cents\nappend: 200 rows | channel is null in 150 and filled in 50\nappend: the file of day 4 calls field id 6 amount_cents\ndrop and add: columns 1 order_id, 2 customer_id, 3 store_id, 4 ordered_at, 5 status, 6 amount_cents, 8 channel\ndrop and add: channel is filled in 0 of 200 rows, so the old values are not back\nspec: 0 | day(ordered_at)\nspec: 1 | day(ordered_at), bucket[4](store_id)\nlayout: spec 0 | 4 files | 200 rows | for example data/ordered_day=2026-03-01/00000-0-u1.parquet\nlayout: spec 1 | 8 files | 100 rows | for example data/ordered_day=2026-03-05/store_bucket=0/00000-3-u2.parquet\nplan: store_id = 3 | 6 of 12 files | spec 0: 4 of 4, spec 1: 2 of 8\nplan: customer_id = 7 | 12 of 12 files | spec 0: 4 of 4, spec 1: 8 of 8",
  "ice.health.run": "python iceberg_health.py\nstream: 60 appends | 60 data files | 60 snapshots | 300 rows\nstream: a data file holds 5 rows | together the files hold 161242 bytes\nstream: the current snapshot lists 60 manifests\nstream: a query for the orders of one day opens 20 of 60 files\nstream: on disk 60 data files, 60 manifests, 60 manifest lists, 61 metadata files\nrewrite: the table has 3 data files now, with 100 and 100 and 100 rows\nrewrite: the snapshots are 62 now, the last two are delete and append\nrewrite: a query for one day opens 1 of 3 files\nrewrite: on disk 63 data files, 62 manifests, 62 manifest lists, 62 metadata files\nrewrite: no file was deleted, the 60 small files are still listed by the old snapshots | 0 files are listed by no snapshot\nrewrite: time travel to the snapshot before the rewrite still reads 300 rows\nexpire: 1 snapshot is left\nexpire: time travel to the first snapshot fails | ValueError: Snapshot not found: s1\nexpire: on disk 63 data files, 62 manifests, 62 manifest lists, 63 metadata files\nexpire: 182 files on disk are listed by no snapshot now | 60 of them are data files\nexpire: a query for one day opens 1 of 3 files\ncleanup: on disk 3 data files, 1 manifests, 1 manifest lists, 63 metadata files\ncleanup: the table still reads 300 rows | 0 orphans left\ncleanup: a query for one day opens 1 of 3 files\nerase: customer 7 had 12 orders | the delete made one overwrite snapshot | data files deleted 3, added 3 | records deleted 300, added 288\nerase: the table reads 288 rows, 0 of customer 7\nerase: time travel to the snapshot before the delete reads 12 orders of customer 7\nerase: a plain read of the Parquet files finds 12 orders of customer 7 in 3 files\nerase: after expire and cleanup a plain read of the files finds 0 orders of customer 7 | the table reads 288 rows\nerase: time travel to the snapshot before the delete fails | ValueError\nerase: on disk 3 data files, 2 manifests, 1 manifest lists, 65 metadata files",
  "ice.race.run": "python iceberg_race.py\nappends: both writers appended 50 orders | the table has 250 rows and 5 snapshots\nappends: the second writer was refused 1 time and retried 1 time | refused: Requirement failed: branch main has changed: expected id s1, found s2 | then accepted\nappends: the snapshots have the sequence numbers 1, 2, 3, 4, 5, and the last two list 4 and 5 data files\nappends: files that no snapshot lists | none\ndeletes in different files: orders 5 and 75 | the second delete was accepted after 1 retry\ndeletes in different files: order 5 is gone and order 75 is gone | the table has 248 rows\ndeletes in different files: the catalog answered the second writer | refused: Requirement failed: branch main has changed: expected id s3, found s4 | then accepted\ndeletes in different files: files that no snapshot lists | none\ndeletes in the same file: orders 6 and 7 | the second delete failed after 1 retry | ValidationException: Added data files were found matching the filter for snapshots set()!\ndeletes in the same file: order 6 is gone and order 7 is still there | the table has 247 rows\ndeletes in the same file: the catalog answered the second writer | refused: Requirement failed: branch main has changed: expected id s5, found s6\ndeletes in the same file: files that no snapshot lists | 1 data file\nschema: the second change failed | CommitFailedException: Requirement failed: current schema id has changed: expected 0, found 1\nschema: three more tries on the same table object | 3 failed with the same message | the object still thinks the schema id is 0, the catalog says 1\nschema: after a reload the same change works | the columns are order_id, customer_id, store_id, ordered_at, status, total_cents, channel, region\nreader: it read 247 rows before the commit and 247 rows after it | a new reader reads 267 rows\ncrash: before it the table reads 267 rows | files that no snapshot lists | 1 data file\ncrash: the writer was killed before the commit\ncrash: the table reads 267 rows, as before | the writer left 1 data file, 1 manifest, 1 manifest list on disk\ncrash: files that no snapshot lists now | 2 data files, 1 manifest, 1 manifest list",
  "ice.rows.run": "python iceberg_rows.py\ntime travel: snapshot with sequence 1 holds 50 rows\ntime travel: snapshot with sequence 2 holds 100 rows\ntime travel: snapshot with sequence 3 holds 150 rows\ndelete: order 5 | 149 rows now | operation overwrite | data files deleted 1, added 1 | records deleted 50, added 49\ndelete: the new snapshot lists 4 manifests\nentry: ADDED | data/ordered_day=2026-03-01/00000-0-u1.parquet | 49 records\nentry: DELETED | data/ordered_day=2026-03-01/00000-0-u2.parquet | 50 records\nentry: ADDED | data/ordered_day=2026-03-02/00000-0-u3.parquet | 50 records\nentry: ADDED | data/ordered_day=2026-03-03/00000-0-u4.parquet | 50 records\nupsert: 15 rows in | updated 9 | inserted 6 | the table has 155 rows\nupsert: one call made 3 snapshots in 1 commit | overwrite, append, append\nupsert: order 5 is back in the table\ntag: before-upsert names snapshot with sequence 4 and reads 149 rows\nrollback: the table has 149 rows, order 5 is gone, and it still keeps 7 snapshots\nincremental: the appends after snapshot 1 up to snapshot 3 hold 100 rows\ndrop day: 99 rows now | operation delete | data files deleted 1, added 0 | records deleted 50, added 0",
  "ice.tour.catalog_row": "table_namespace | table_name | metadata_location | previous_metadata_location\nsales | orders | file:///work/lake/iceberg/warehouse/sales/orders/metadata/00003-u1.metadata.json | file:///work/lake/iceberg/warehouse/sales/orders/metadata/00002-u2.metadata.json",
  "ice.tour.manifest": "[\n  {\n    \"status\": 1,\n    \"snapshot_id\": s1,\n    \"sequence_number\": null,\n    \"file_sequence_number\": null,\n    \"data_file\": {\n      \"content\": 0,\n      \"file_path\": \"file:///work/lake/iceberg/warehouse/sales/orders/data/ordered_day=2026-03-01/00000-0-u3.parquet\",\n      \"file_format\": \"PARQUET\",\n      \"partition\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"record_count\": 50,\n      \"file_size_in_bytes\": 3136,\n      \"column_sizes\": {\n        \"1\": 214,\n        \"2\": 204,\n        \"3\": 156,\n        \"4\": 377,\n        \"5\": 90,\n        \"6\": 151\n      },\n      \"value_counts\": {\n        \"1\": 50,\n        \"2\": 50,\n        \"3\": 50,\n        \"4\": 50,\n        \"5\": 50,\n        \"6\": 50\n      },\n      \"null_value_counts\": {\n        \"1\": 0,\n        \"2\": 0,\n        \"3\": 0,\n        \"4\": 0,\n        \"5\": 0,\n        \"6\": 0\n      },\n      \"nan_value_counts\": [],\n      \"lower_bounds\": {\n        \"1\": \"0x0100000000000000\",\n        \"2\": \"0x0100000000000000\",\n        \"3\": \"0x0100000000000000\",\n        \"4\": \"0x0011cc3feb4b0600\",\n        \"5\": \"0x504c41434544\",\n        \"6\": \"0x8403000000000000\"\n      },\n      \"upper_bounds\": {\n        \"1\": \"0x3200000000000000\",\n        \"2\": \"0x1900000000000000\",\n        \"3\": \"0x0c00000000000000\",\n        \"4\": \"0x00f2750af04b0600\",\n        \"5\": \"0x504c41434544\",\n        \"6\": \"0xfc08000000000000\"\n      },\n      \"key_metadata\": null,\n      \"split_offsets\": [\n        4\n      ],\n      \"equality_ids\": null,\n      \"sort_order_id\": null\n    }\n  }\n]",
  "ice.tour.manifest_list": "[\n  {\n    \"manifest_path\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/u5-m0.avro\",\n    \"partition_spec_id\": 0,\n    \"content\": 0,\n    \"sequence_number\": 3,\n    \"min_sequence_number\": 3,\n    \"added_snapshot_id\": s3,\n    \"added_files_count\": 1,\n    \"existing_files_count\": 0,\n    \"deleted_files_count\": 0,\n    \"added_rows_count\": 50,\n    \"existing_rows_count\": 0,\n    \"deleted_rows_count\": 0,\n    \"partitions\": [\n      {\n        \"contains_null\": false,\n        \"contains_nan\": false,\n        \"lower_bound\": \"0x23500000\",\n        \"upper_bound\": \"0x23500000\"\n      }\n    ],\n    \"key_metadata\": null\n  },\n  {\n    \"manifest_path\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/u4-m0.avro\",\n    \"partition_spec_id\": 0,\n    \"content\": 0,\n    \"sequence_number\": 2,\n    \"min_sequence_number\": 2,\n    \"added_snapshot_id\": s2,\n    \"added_files_count\": 1,\n    \"existing_files_count\": 0,\n    \"deleted_files_count\": 0,\n    \"added_rows_count\": 50,\n    \"existing_rows_count\": 0,\n    \"deleted_rows_count\": 0,\n    \"partitions\": [\n      {\n        \"contains_null\": false,\n        \"contains_nan\": false,\n        \"lower_bound\": \"0x22500000\",\n        \"upper_bound\": \"0x22500000\"\n      }\n    ],\n    \"key_metadata\": null\n  },\n  {\n    \"manifest_path\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/u3-m0.avro\",\n    \"partition_spec_id\": 0,\n    \"content\": 0,\n    \"sequence_number\": 1,\n    \"min_sequence_number\": 1,\n    \"added_snapshot_id\": s1,\n    \"added_files_count\": 1,\n    \"existing_files_count\": 0,\n    \"deleted_files_count\": 0,\n    \"added_rows_count\": 50,\n    \"existing_rows_count\": 0,\n    \"deleted_rows_count\": 0,\n    \"partitions\": [\n      {\n        \"contains_null\": false,\n        \"contains_nan\": false,\n        \"lower_bound\": \"0x21500000\",\n        \"upper_bound\": \"0x21500000\"\n      }\n    ],\n    \"key_metadata\": null\n  }\n]",
  "ice.tour.metadata": "{\n  \"location\": \"file:///work/lake/iceberg/warehouse/sales/orders\",\n  \"table-uuid\": \"u6\",\n  \"last-updated-ms\": <ms>,\n  \"last-column-id\": 6,\n  \"schemas\": [\n    {\n      \"type\": \"struct\",\n      \"fields\": [\n        {\n          \"id\": 1,\n          \"name\": \"order_id\",\n          \"type\": \"long\",\n          \"required\": true\n        },\n        {\n          \"id\": 2,\n          \"name\": \"customer_id\",\n          \"type\": \"long\",\n          \"required\": false\n        },\n        {\n          \"id\": 3,\n          \"name\": \"store_id\",\n          \"type\": \"long\",\n          \"required\": false\n        },\n        {\n          \"id\": 4,\n          \"name\": \"ordered_at\",\n          \"type\": \"timestamptz\",\n          \"required\": false\n        },\n        {\n          \"id\": 5,\n          \"name\": \"status\",\n          \"type\": \"string\",\n          \"required\": false\n        },\n        {\n          \"id\": 6,\n          \"name\": \"total_cents\",\n          \"type\": \"long\",\n          \"required\": false\n        }\n      ],\n      \"schema-id\": 0,\n      \"identifier-field-ids\": []\n    }\n  ],\n  \"current-schema-id\": 0,\n  \"partition-specs\": [\n    {\n      \"spec-id\": 0,\n      \"fields\": [\n        {\n          \"source-id\": 4,\n          \"field-id\": 1000,\n          \"transform\": \"day\",\n          \"name\": \"ordered_day\"\n        }\n      ]\n    }\n  ],\n  \"default-spec-id\": 0,\n  \"last-partition-id\": 1000,\n  \"properties\": {},\n  \"current-snapshot-id\": s3,\n  \"snapshots\": [\n    {\n      \"snapshot-id\": s1,\n      \"sequence-number\": 1,\n      \"timestamp-ms\": <ms>,\n      \"manifest-list\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/snap-s1-0-u3.avro\",\n      \"summary\": {\n        \"operation\": \"append\",\n        \"added-files-size\": \"3136\",\n        \"added-data-files\": \"1\",\n        \"added-records\": \"50\",\n        \"changed-partition-count\": \"1\",\n        \"total-data-files\": \"1\",\n        \"total-delete-files\": \"0\",\n        \"total-records\": \"50\",\n        \"total-files-size\": \"3136\",\n        \"total-position-deletes\": \"0\",\n        \"total-equality-deletes\": \"0\"\n      },\n      \"schema-id\": 0\n    },\n    {\n      \"snapshot-id\": s2,\n      \"parent-snapshot-id\": s1,\n      \"sequence-number\": 2,\n      \"timestamp-ms\": <ms>,\n      \"manifest-list\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/snap-s2-0-u4.avro\",\n      \"summary\": {\n        \"operation\": \"append\",\n        \"added-files-size\": \"3148\",\n        \"added-data-files\": \"1\",\n        \"added-records\": \"50\",\n        \"changed-partition-count\": \"1\",\n        \"total-data-files\": \"2\",\n        \"total-delete-files\": \"0\",\n        \"total-records\": \"100\",\n        \"total-files-size\": \"6284\",\n        \"total-position-deletes\": \"0\",\n        \"total-equality-deletes\": \"0\"\n      },\n      \"schema-id\": 0\n    },\n    {\n      \"snapshot-id\": s3,\n      \"parent-snapshot-id\": s2,\n      \"sequence-number\": 3,\n      \"timestamp-ms\": <ms>,\n      \"manifest-list\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/snap-s3-0-u5.avro\",\n      \"summary\": {\n        \"operation\": \"append\",\n        \"added-files-size\": \"3152\",\n        \"added-data-files\": \"1\",\n        \"added-records\": \"50\",\n        \"changed-partition-count\": \"1\",\n        \"total-data-files\": \"3\",\n        \"total-delete-files\": \"0\",\n        \"total-records\": \"150\",\n        \"total-files-size\": \"9436\",\n        \"total-position-deletes\": \"0\",\n        \"total-equality-deletes\": \"0\"\n      },\n      \"schema-id\": 0\n    }\n  ],\n  \"snapshot-log\": [\n    {\n      \"snapshot-id\": s1,\n      \"timestamp-ms\": <ms>\n    },\n    {\n      \"snapshot-id\": s2,\n      \"timestamp-ms\": <ms>\n    },\n    {\n      \"snapshot-id\": s3,\n      \"timestamp-ms\": <ms>\n    }\n  ],\n  \"metadata-log\": [\n    {\n      \"metadata-file\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/00000-u7.metadata.json\",\n      \"timestamp-ms\": <ms>\n    },\n    {\n      \"metadata-file\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/00001-u8.metadata.json\",\n      \"timestamp-ms\": <ms>\n    },\n    {\n      \"metadata-file\": \"file:///work/lake/iceberg/warehouse/sales/orders/metadata/00002-u2.metadata.json\",\n      \"timestamp-ms\": <ms>\n    }\n  ],\n  \"sort-orders\": [\n    {\n      \"order-id\": 0,\n      \"fields\": []\n    }\n  ],\n  \"default-sort-order-id\": 0,\n  \"refs\": {\n    \"main\": {\n      \"snapshot-id\": s3,\n      \"type\": \"branch\"\n    }\n  },\n  \"statistics\": [],\n  \"partition-statistics\": [],\n  \"format-version\": 2,\n  \"last-sequence-number\": 3\n}",
  "ice.tour.run": "python iceberg_tour.py\ndisk: 3 data files\ndisk: 4 metadata files\ndisk: 3 manifest lists\ndisk: 3 manifests\ndisk: the data files hold 9436 bytes\ncatalog: sales.orders points to metadata/00003-u1.metadata.json\ncatalog: the pointer was metadata/00002-u2.metadata.json before the last commit\nmetadata: format version 2, 6 columns, current snapshot is the one with sequence number 3\ncolumn: id 1 | order_id | long | required\ncolumn: id 2 | customer_id | long | optional\ncolumn: id 3 | store_id | long | optional\ncolumn: id 4 | ordered_at | timestamptz | optional\ncolumn: id 5 | status | string | optional\ncolumn: id 6 | total_cents | long | optional\nspec: 0 | day(ordered_at) as ordered_day\nsnapshot: sequence 1 | append | +1 files | +50 records | 50 records in total | metadata/snap-s1-0-u3.avro\nsnapshot: sequence 2 | append | +1 files | +50 records | 100 records in total | metadata/snap-s2-0-u4.avro\nsnapshot: sequence 3 | append | +1 files | +50 records | 150 records in total | metadata/snap-s3-0-u5.avro\nmetadata: the table is at snapshot s3, branch main\nmanifest list: metadata/snap-s3-0-u5.avro names 3 manifests\nmanifest: metadata/u5-m0.avro | added in snapshot s3 | 1 file | 50 rows | days 2026-03-03 to 2026-03-03\nmanifest: metadata/u4-m0.avro | added in snapshot s2 | 1 file | 50 rows | days 2026-03-02 to 2026-03-02\nmanifest: metadata/u3-m0.avro | added in snapshot s1 | 1 file | 50 rows | days 2026-03-01 to 2026-03-01\nentry: status 1 (1 means added) | data/ordered_day=2026-03-03/00000-0-u5.parquet | 50 records | 3152 bytes\nentry: partition 2026-03-03\nentry: order_id from 101 to 150\nentry: ordered_at from 2026-03-03 11:47 to 2026-03-03 17:30\nbounds: 2026-03-01 | order_id 1 to 50 | customer_id 1 to 25 | store_id 1 to 12 | ordered_at 2026-03-01 00:07 to 2026-03-01 05:50\nbounds: 2026-03-02 | order_id 51 to 100 | customer_id 1 to 25 | store_id 1 to 12 | ordered_at 2026-03-02 05:57 to 2026-03-02 11:40\nbounds: 2026-03-03 | order_id 101 to 150 | customer_id 1 to 25 | store_id 1 to 12 | ordered_at 2026-03-03 11:47 to 2026-03-03 17:30\nplan: ordered_at on 2026-03-02 | 1 of 3 files\nplan: order_id = 75 | 1 of 3 files\nplan: customer_id = 7 | 3 of 3 files",
  "ice.tour.tree": "data/ordered_day=2026-03-01/00000-0-u3.parquet\ndata/ordered_day=2026-03-02/00000-0-u4.parquet\ndata/ordered_day=2026-03-03/00000-0-u5.parquet\nmetadata/00000-u7.metadata.json\nmetadata/00001-u8.metadata.json\nmetadata/00002-u2.metadata.json\nmetadata/00003-u1.metadata.json\nmetadata/snap-s1-0-u3.avro\nmetadata/snap-s2-0-u4.avro\nmetadata/snap-s3-0-u5.avro\nmetadata/u3-m0.avro\nmetadata/u4-m0.avro\nmetadata/u5-m0.avro",
  "plain.run": "python plain_folder.py\n1. half a write\nhalf: after file 1 the reader counts 50 rows\nhalf: after file 2 the reader counts 100 rows\nhalf: after file 3 the reader counts 150 rows\nhalf: the job is done at 150 rows, and no reader could tell which of those counts was the finished one\n2. fixing one row\nrewrite in place: a reader that arrives halfway fails: Invalid Input Error: No magic bytes found at end of file 'lake/orders_plain/day=2026-03-01/part-0.parquet'\nrewrite in place: after the write the reader counts 50 rows for day 1\nrewrite beside: between the new file and the delete the reader counts 100 rows for day 1, and the day has 50\nrewrite beside: after the delete the reader counts 50 rows for day 1, and the old version of the day is gone\n3. a renamed column\nrename: a plain read fails: Invalid Input Error: Failed to read file \"lake/orders_plain/day=2026-03-04/part-0.parquet\": schema mismatch in glob: column \"total_cents\" was read from the original file \"lake/orders_plain/day=2026-03-01/part-1.parquet\", but could not be found in file \"lake/orders_plain/day=2026-03-04/part-0.parquet\".\nrename: with union_by_name the sum of total_cents is 240000, the real total is 320000, and no error was raised\n4. two writers\nwriters: two jobs wrote 25 rows each, the folder holds 25 rows for day 5, and neither job saw an error",
  "replay.log3": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"DELETE\",\n      \"operationParameters\": {\n        \"predicate\": \"order_id = 5\"\n      },\n      \"operationMetrics\": {\n        \"num_added_files\": 1,\n        \"num_copied_rows\": 49,\n        \"num_deleted_rows\": 1,\n        \"num_removed_files\": 1\n      },\n      \"readVersion\": 2,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u11\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u4-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 49,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 50,\n          \"ordered_at\": \"2026-03-01T05:50:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": true,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "replay.log5": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"MERGE\",\n      \"operationParameters\": {\n        \"matchedPredicates\": \"[{\\\"actionType\\\":\\\"update\\\"}]\",\n        \"mergePredicate\": \"t.order_id = s.order_id AND t.ordered_day = s.ordered_day\",\n        \"notMatchedBySourcePredicates\": \"[]\",\n        \"notMatchedPredicates\": \"[{\\\"actionType\\\":\\\"insert\\\"}]\"\n      },\n      \"operationMetrics\": {\n        \"num_output_rows\": 55,\n        \"num_source_rows\": 15,\n        \"num_target_files_added\": 2,\n        \"num_target_files_removed\": 1,\n        \"num_target_files_scanned\": 3,\n        \"num_target_files_skipped_during_scan\": 0,\n        \"num_target_rows_copied\": 40,\n        \"num_target_rows_deleted\": 0,\n        \"num_target_rows_inserted\": 6,\n        \"num_target_rows_updated\": 9\n      },\n      \"readVersion\": 4,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u12\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u6-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 50,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PACKED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 50,\n          \"ordered_at\": \"2026-03-01T05:50:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-04/part-00000-u7-c000.snappy.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-04\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": true,\n      \"stats\": {\n        \"numRecords\": 5,\n        \"minValues\": {\n          \"customer_id\": 2,\n          \"order_id\": 151,\n          \"ordered_at\": \"2026-03-04T17:37:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 2,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 16,\n          \"order_id\": 155,\n          \"ordered_at\": \"2026-03-04T18:05:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 11,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u5-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": true,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "replay.log8": "[\n  {\n    \"commitInfo\": {\n      \"timestamp\": <ms>,\n      \"operation\": \"OPTIMIZE\",\n      \"operationParameters\": {\n        \"predicate\": \"[]\",\n        \"targetSize\": \"104857600\"\n      },\n      \"operationMetrics\": {\n        \"maxBinSpanFiles\": 2,\n        \"numBatches\": 2,\n        \"numFilesAdded\": 1,\n        \"numFilesRemoved\": 2,\n        \"partitionsOptimized\": 1,\n        \"plannerStrategy\": \"preserveLocality\",\n        \"preserveInsertionOrder\": true,\n        \"preservedStableOrder\": true,\n        \"totalConsideredFiles\": 6,\n        \"totalFilesSkipped\": 4\n      },\n      \"readVersion\": 7,\n      \"engineInfo\": \"delta-rs:py-1.7.0\",\n      \"clientVersion\": \"delta-rs.py-1.7.0\",\n      \"txnId\": \"u13\"\n    }\n  },\n  {\n    \"add\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u10-c000.zstd.parquet\",\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\",\n      \"modificationTime\": <ms>,\n      \"dataChange\": false,\n      \"stats\": {\n        \"numRecords\": 55,\n        \"minValues\": {\n          \"customer_id\": 1,\n          \"order_id\": 1,\n          \"ordered_at\": \"2026-03-01T00:07:00Z\",\n          \"status\": \"PACKED\",\n          \"store_id\": 1,\n          \"total_cents\": 900\n        },\n        \"maxValues\": {\n          \"customer_id\": 25,\n          \"order_id\": 904,\n          \"ordered_at\": \"2026-03-01T09:28:00Z\",\n          \"status\": \"PLACED\",\n          \"store_id\": 12,\n          \"total_cents\": 2300\n        },\n        \"nullCount\": {\n          \"customer_id\": 0,\n          \"order_id\": 0,\n          \"ordered_at\": 0,\n          \"status\": 0,\n          \"store_id\": 0,\n          \"total_cents\": 0\n        }\n      },\n      \"baseRowId\": null,\n      \"clusteringProvider\": null,\n      \"defaultRowCommitVersion\": null,\n      \"tags\": null\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u6-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": false,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  },\n  {\n    \"remove\": {\n      \"path\": \"ordered_day=2026-03-01/part-00000-u8-c000.snappy.parquet\",\n      \"deletionTimestamp\": <ms>,\n      \"dataChange\": false,\n      \"extendedFileMetadata\": true,\n      \"partitionValues\": {\n        \"ordered_day\": \"2026-03-01\"\n      },\n      \"size\": \"<bytes>\"\n    }\n  }\n]",
  "replay.run": "python replay_log.py\nhistory: 10 versions | 0 WRITE, 1 WRITE, 2 WRITE, 3 DELETE, 4 UPDATE, 5 MERGE, 6 WRITE, 7 WRITE, 8 OPTIMIZE, 9 DELETE\nhistory: the checkpoint is at version 5\nversion 0 | WRITE | 1 live files | 50 rows by the statistics | replay started at the first commit | same as delta-rs\nversion 1 | WRITE | 2 live files | 100 rows by the statistics | replay started at the first commit | same as delta-rs\nversion 2 | WRITE | 3 live files | 150 rows by the statistics | replay started at the first commit | same as delta-rs\nversion 3 | DELETE | 3 live files | 149 rows by the statistics | replay started at the first commit | same as delta-rs\nversion 4 | UPDATE | 3 live files | 149 rows by the statistics | replay started at the first commit | same as delta-rs\nversion 5 | MERGE | 4 live files | 155 rows by the statistics | replay started at the checkpoint of version 5 | same as delta-rs\nversion 6 | WRITE | 5 live files | 160 rows by the statistics | replay started at the checkpoint of version 5 | same as delta-rs\nversion 7 | WRITE | 6 live files | 210 rows by the statistics | replay started at the checkpoint of version 5 | same as delta-rs\nversion 8 | OPTIMIZE | 5 live files | 210 rows by the statistics | replay started at the checkpoint of version 5 | same as delta-rs\nversion 9 | DELETE | 4 live files | 160 rows by the statistics | replay started at the checkpoint of version 5 | same as delta-rs\nreplay: 10 versions compared, 0 differences\ncheckpoint: version 5 holds 4 add actions, 1 metaData, 1 protocol\ncheckpoint: the log files 0 to 5 were still there",
  "tool.versions": "python --version\nPython 3.13.18\n\npip list | grep -E \"pyiceberg|deltalake|pyarrow|duckdb|fastavro\"\npyiceberg 0.12.0\npyiceberg-core 0.10.1\ndeltalake 1.7.0\npyarrow 26.0.1\nduckdb 2.0.1\nfastavro 1.14.0"
 }
};
