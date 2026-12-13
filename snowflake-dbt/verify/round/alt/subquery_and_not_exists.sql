{{
    config(
        materialized='incremental',
        unique_key='order_id',
        incremental_strategy='merge'
    )
}}

with batch as (

    select order_id, order_status, order_total_usd, updated_at, loaded_at
    from {{ source('brewline', 'orders') }}

    {% if is_incremental() %}
    where loaded_at > (
        select coalesce(max(loaded_at), timestamp '1900-01-01') from {{ this }}
    )
    {% endif %}

),

ranked as (

    select
        batch.*,
        row_number() over (
            partition by order_id
            order by updated_at desc, loaded_at desc
        ) as version_rank
    from batch

)

select order_id, order_status, order_total_usd, updated_at, loaded_at
from ranked
where version_rank = 1
{% if is_incremental() %}
  and not exists (
      select 1
      from {{ this }} as existing
      where existing.order_id = ranked.order_id and existing.updated_at >= ranked.updated_at
  )
{% endif %}
