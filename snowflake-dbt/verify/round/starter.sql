{{ config(materialized='incremental', unique_key='order_id') }}

-- 1. Read raw.orders. A run must read only the rows that were loaded since the last run.
-- 2. Keep the newest version of each order inside the batch.
-- 3. Never let an older version replace a newer one that the table already holds.
select *
from {{ source('brewline', 'orders') }}
