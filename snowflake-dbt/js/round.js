window.LAB = window.LAB || {};
LAB.round = {
 "meta": {
  "dbt-core": "1.12.8",
  "dbt-duckdb": "1.11.1",
  "duckdb": "2.0.1",
  "python": "3.13.18",
  "recorded_on": "2026-12-13",
  "canary_order": 5,
  "canary_status": "canary",
  "note": "Recorded by snowflake-dbt/verify/capture_round.py with dbt-core and dbt-duckdb on DuckDB. Nothing ran on Snowflake."
 },
 "files": {
  "solution": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "starter": "{{ config(materialized='incremental', unique_key='order_id') }}\n\n-- 1. Read raw.orders. A run must read only the rows that were loaded since the last run.\n-- 2. Keep the newest version of each order inside the batch.\n-- 3. Never let an older version replace a newer one that the table already holds.\nselect *\nfrom {{ source('brewline', 'orders') }}\n",
  "wrong/filter_on_updated_at": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where updated_at > (\n        select coalesce(max(updated_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "wrong/no_dedupe": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "wrong/no_guard": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n",
  "wrong/dedupe_by_loaded_at": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "wrong/table_instead_of_incremental": "{{ config(materialized='table') }}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "wrong/no_unique_key": "{{\n    config(\n        materialized='incremental',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n    {% if is_incremental() %}\n    where loaded_at > (\n        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}\n    )\n    {% endif %}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n",
  "wrong/reads_everything": "{{\n    config(\n        materialized='incremental',\n        unique_key='order_id',\n        incremental_strategy='merge'\n    )\n}}\n\nwith batch as (\n\n    select order_id, order_status, order_total_usd, updated_at, loaded_at\n    from {{ source('brewline', 'orders') }}\n\n),\n\nnewest as (\n\n    select *\n    from batch\n    qualify row_number() over (\n        partition by order_id\n        order by updated_at desc, loaded_at desc\n    ) = 1\n\n)\n\nselect newest.*\nfrom newest\n\n{% if is_incremental() %}\nleft join {{ this }} as existing on existing.order_id = newest.order_id\nwhere existing.order_id is null or newest.updated_at > existing.updated_at\n{% endif %}\n"
 },
 "tables": {
  "raw.load1": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "placed",
     "10.00",
     "2026-03-01 08:00:00",
     "2026-03-01 09:00:00"
    ],
    [
     2,
     "placed",
     "20.00",
     "2026-03-01 08:05:00",
     "2026-03-01 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "placed",
     "15.00",
     "2026-03-01 08:10:00",
     "2026-03-01 09:00:03"
    ],
    [
     4,
     "placed",
     "30.00",
     "2026-03-01 08:15:00",
     "2026-03-01 09:00:04"
    ]
   ]
  },
  "raw.load2": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "shipped",
     "10.00",
     "2026-03-02 07:00:00",
     "2026-03-02 09:00:00"
    ],
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     4,
     "placed",
     "30.00",
     "2026-03-01 08:15:00",
     "2026-03-02 09:00:03"
    ],
    [
     5,
     "placed",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ]
   ]
  },
  "raw.load3": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     2,
     "placed",
     "20.00",
     "2026-03-01 08:05:00",
     "2026-03-03 09:00:00"
    ],
    [
     6,
     "placed",
     "7.00",
     "2026-03-01 07:00:00",
     "2026-03-03 09:00:01"
    ],
    [
     3,
     "cancelled",
     "15.00",
     "2026-03-03 08:00:00",
     "2026-03-03 09:00:02"
    ]
   ]
  },
  "table.run 1": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "placed",
     "10.00",
     "2026-03-01 08:00:00",
     "2026-03-01 09:00:00"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "placed",
     "15.00",
     "2026-03-01 08:10:00",
     "2026-03-01 09:00:03"
    ],
    [
     4,
     "placed",
     "30.00",
     "2026-03-01 08:15:00",
     "2026-03-01 09:00:04"
    ]
   ]
  },
  "table.run 2": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "placed",
     "15.00",
     "2026-03-01 08:10:00",
     "2026-03-01 09:00:03"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     5,
     "placed",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ]
   ]
  },
  "table.canary": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "placed",
     "15.00",
     "2026-03-01 08:10:00",
     "2026-03-01 09:00:03"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     5,
     "canary",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ]
   ]
  },
  "table.run 3": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "cancelled",
     "15.00",
     "2026-03-03 08:00:00",
     "2026-03-03 09:00:02"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     5,
     "canary",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ],
    [
     6,
     "placed",
     "7.00",
     "2026-03-01 07:00:00",
     "2026-03-03 09:00:01"
    ]
   ]
  },
  "table.run 4": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "cancelled",
     "15.00",
     "2026-03-03 08:00:00",
     "2026-03-03 09:00:02"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     5,
     "canary",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ],
    [
     6,
     "placed",
     "7.00",
     "2026-03-01 07:00:00",
     "2026-03-03 09:00:01"
    ]
   ]
  },
  "table.full refresh": {
   "cols": [
    "order_id",
    "order_status",
    "order_total_usd",
    "updated_at",
    "loaded_at"
   ],
   "rows": [
    [
     1,
     "delivered",
     "10.00",
     "2026-03-02 08:30:00",
     "2026-03-02 09:00:01"
    ],
    [
     2,
     "shipped",
     "20.00",
     "2026-03-01 08:30:00",
     "2026-03-01 09:00:02"
    ],
    [
     3,
     "cancelled",
     "15.00",
     "2026-03-03 08:00:00",
     "2026-03-03 09:00:02"
    ],
    [
     4,
     "shipped",
     "30.00",
     "2026-03-02 08:45:00",
     "2026-03-02 09:00:02"
    ],
    [
     5,
     "placed",
     "12.50",
     "2026-03-02 08:00:00",
     "2026-03-02 09:00:04"
    ],
    [
     6,
     "placed",
     "7.00",
     "2026-03-01 07:00:00",
     "2026-03-03 09:00:01"
    ]
   ]
  }
 },
 "checks": {
  "solution": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": true,
    "said": ""
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ],
  "filter_on_updated_at": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": true,
    "said": ""
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": false,
    "said": "order 6 is missing"
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ],
  "no_dedupe": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": false,
    "said": "order 2 is in the table 2 times"
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": false,
    "said": "order 1 has status 'shipped', and the newest version says 'delivered'"
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": false,
    "said": "order 2 is in the table 2 times"
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": false,
    "said": "order 1 is in the table 3 times; order 2 is in the table 3 times (and 2 more)"
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ],
  "no_guard": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": true,
    "said": ""
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": false,
    "said": "order 2 has status 'placed', and the newest version says 'shipped'"
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ],
  "dedupe_by_loaded_at": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": false,
    "said": "order 4 has status 'placed', and the newest version says 'shipped'"
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": false,
    "said": "order 2 has status 'placed', and the newest version says 'shipped'; order 4 has status 'placed', and the newest version says 'shipped'"
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ],
  "table_instead_of_incremental": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": true,
    "said": ""
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": false,
    "said": "order 5 was rebuilt: its hand-made status 'canary' is gone"
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": false,
    "said": "the model is materialized as 'table', not incremental"
   }
  ],
  "no_unique_key": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": false,
    "said": "order 1 is in the table 2 times; order 4 is in the table 2 times"
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": false,
    "said": "order 3 is in the table 2 times"
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": false,
    "said": "the model has no unique_key"
   }
  ],
  "reads_everything": [
   {
    "id": "first-build",
    "title": "The first build keeps the newest version of each order",
    "ok": true,
    "said": ""
   },
   {
    "id": "two-versions",
    "title": "Two versions of one order in a batch: the newest one wins, even when the older one was loaded last",
    "ok": true,
    "said": ""
   },
   {
    "id": "new-order",
    "title": "A new order in the second batch is added",
    "ok": true,
    "said": ""
   },
   {
    "id": "canary",
    "title": "An order that is not in the batch is left as it was",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-old",
    "title": "An old version that arrives late does not replace a newer one",
    "ok": true,
    "said": ""
   },
   {
    "id": "late-new",
    "title": "A new order that is older than everything in the table is still added",
    "ok": true,
    "said": ""
   },
   {
    "id": "update",
    "title": "An ordinary update in the third batch lands",
    "ok": true,
    "said": ""
   },
   {
    "id": "rerun",
    "title": "A run with no new rows changes nothing",
    "ok": true,
    "said": ""
   },
   {
    "id": "full-refresh",
    "title": "A full refresh gives the table that the raw rows say",
    "ok": true,
    "said": ""
   },
   {
    "id": "config",
    "title": "The model is incremental and has a unique key",
    "ok": true,
    "said": ""
   }
  ]
 },
 "order": [
  "solution",
  "filter_on_updated_at",
  "no_dedupe",
  "no_guard",
  "dedupe_by_loaded_at",
  "table_instead_of_incremental",
  "no_unique_key",
  "reads_everything"
 ],
 "ids": [
  "first-build",
  "two-versions",
  "new-order",
  "canary",
  "late-old",
  "late-new",
  "update",
  "rerun",
  "full-refresh",
  "config"
 ]
};
