/* Written by dev/build-pages.js from dev/guides.js. Do not edit. */
window.DESK_EXAMPLES = {
  "join-total": {
    "title": "A join makes the total too high",
    "sql": "CREATE TABLE practice_orders (\n  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));\nCREATE TABLE practice_payments (\n  order_id INTEGER, method VARCHAR, amount DECIMAL(10,2));\nINSERT INTO practice_orders VALUES\n  (1001,'paid',11.50),\n  (1002,'paid',18.50),\n  (1003,'paid',5.00);\nINSERT INTO practice_payments VALUES\n  (1001,'card',11.50),\n  (1002,'card',10.00),\n  (1002,'wallet',8.50),\n  (1003,'wallet',5.00);\n\n-- The shop sold 35.00. This query says 53.50.\n\nSELECT SUM(o.total) AS sales\nFROM practice_orders o\nJOIN practice_payments p ON p.order_id = o.order_id\nWHERE o.status = 'paid';\n"
  },
  "retry-double": {
    "title": "A retry doubles the report",
    "sql": "CREATE TABLE practice_orders (\n  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));\nINSERT INTO practice_orders VALUES\n  (1001,'paid',11.50),\n  (1002,'paid',18.50),\n  (1003,'paid',5.00);\nCREATE TABLE practice_report (order_id INTEGER, total DECIMAL(10,2));\n\n-- The job, then the retry. The truth is 35.00.\n\nINSERT INTO practice_report (order_id, total)\nSELECT order_id, total FROM practice_orders WHERE status = 'paid';\n\nINSERT INTO practice_report (order_id, total)\nSELECT order_id, total FROM practice_orders WHERE status = 'paid';\n\nSELECT SUM(total) AS sales FROM practice_report;\n"
  },
  "retry-repair": {
    "title": "Repair a doubled report",
    "sql": "CREATE TABLE practice_report_log (\n  order_id INTEGER, total DECIMAL(10,2), run_no INTEGER);\nINSERT INTO practice_report_log VALUES\n  (1001,11.50,1), (1002,18.50,1), (1003,5.00,1),\n  (1001,11.50,2), (1002,16.50,2), (1003,5.00,2);\n\n-- Keep the newest row of each order. The right total is 33.00.\n\nSELECT SUM(total) AS sales\nFROM (\n  SELECT total,\n         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY run_no DESC) AS n\n  FROM practice_report_log\n) newest\nWHERE n = 1;\n"
  }
};
