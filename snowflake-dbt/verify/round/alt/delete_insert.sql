{{
    config(
        materialized='incremental',
        unique_key='order_id',
        incremental_strategy='delete+insert'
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

newest as (

    select *
    from batch
    qualify row_number() over (
        partition by order_id
        order by updated_at desc, loaded_at desc
    ) = 1

)

select newest.*
from newest

{% if is_incremental() %}
left join {{ this }} as existing on existing.order_id = newest.order_id
where existing.order_id is null or newest.updated_at > existing.updated_at
{% endif %}
