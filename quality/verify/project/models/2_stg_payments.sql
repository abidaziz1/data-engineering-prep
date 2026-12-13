-- what the payment system says, with no change
CREATE OR REPLACE TABLE stg_payments AS
SELECT order_id, paid_cents, paid_at
FROM raw_payments;
