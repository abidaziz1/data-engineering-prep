-- the table behind the revenue dashboard
CREATE OR REPLACE TABLE store_scorecard AS
SELECT s.city, s.region, sum(d.revenue_cents) AS revenue_cents, sum(d.orders) AS orders, sum(d.revenue_cents) / sum(d.orders) AS avg_order_cents
FROM daily_sales d
JOIN stores s ON s.store_id = d.store_id
GROUP BY s.city, s.region;
