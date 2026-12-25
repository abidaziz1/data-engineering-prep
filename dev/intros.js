/* What each course page says before its lesson starts, and in search results. dev/build-pages.js writes it into <course>/index.html:
   the heading, the meta description and a short "about" block. The lesson replaces the block when it starts and keeps it, closed, on its first screen.
   desc: for search results, under 160 characters. q and ex: one question from the course and a concrete case of it. more: what it covers and what was run.
   Every example here must match the course: check the lesson before you change one.
   After a change: node dev/build-pages.js && node dev/build-meta.js --pictures && node dev/build-offline.js */
'use strict';
module.exports = {
  'retry-case': {
    desc: 'A night job failed, ran again and doubled a day of sales. Find why with real SQL in your browser and make the job safe to run twice. Free.',
    q: 'A night job failed and ran again. Why did the sales total double?',
    ex: 'Nine coffee orders add up to 127.00. After the retry the report says 254.00, because the first run had already added its rows.',
    more: 'A free, short data engineering lesson that runs in your browser. A night job failed, ran again and doubled the sales report. Make the job safe to run again, and prove it.'
  },
  'sales-report': {
    desc: 'The report says 145.50 and the till says 127.00. Find the order that counts twice and fix the query with real SQL in your browser. Free.',
    q: 'Why is the sales report 18.50 higher than the till?',
    ex: 'One order of 18.50 was paid in two parts. A join gives it two rows, so the total counts it twice.',
    more: 'A free, short data engineering lesson that runs in your browser. The register says 127.00 and the dashboard says 145.50. Find the order that counts twice, fix the SQL, and prove the fix.'
  },
  'aws': {
    desc: 'AWS for data engineers in short lessons: S3, IAM, Glue, Athena, Redshift, streaming, security and cost, with interview questions. Free.',
    q: 'Why can one query on your data lake cost far more than you expected?',
    ex: 'Athena bills for the data a query reads. The same question over CSV files and over partitioned Parquet can read very different amounts.',
    more: 'A guided, press-Next course on AWS for data engineers: the account and the bill, S3, IAM, the Glue Data Catalog, Athena, Redshift, Kinesis and CDC, Lambda and queues, Step Functions, security and networking, cost, and infrastructure as code. SDK behaviour, signing, policies, file layouts and templates were recorded or checked with open-source tools. Interview questions for junior and senior roles.'
  },
  'azure': {
    desc: 'Azure for data engineers: ADLS Gen2, Entra ID, Data Factory, Synapse, Event Hubs, security and cost, with interview questions. Free.',
    q: 'You are Owner of the subscription and still get a 403 when you read a file. Why?',
    ex: 'Owner manages resources and gives no right to read data. You need a data role, such as Storage Blob Data Reader.',
    more: 'A guided, press-Next course on Azure for data engineers: the tenant and the bill, storage accounts and ADLS Gen2, Microsoft Entra ID and managed identities, Data Factory, Spark and the catalog, Synapse serverless and dedicated SQL pools, Event Hubs, Event Grid, queues and Functions, Key Vault and private networking, cost and monitoring, and Bicep. SDK behaviour, SAS signing, error codes, queues, Event Hubs checkpoints and file layouts were recorded against an open-source storage emulator. Interview questions for junior and senior roles.'
  },
  'gcp': {
    desc: 'Google Cloud for data engineers: BigQuery, Cloud Storage, Pub/Sub, Dataflow, Composer and IAM, with interview questions and answers. Free.',
    q: 'Pub/Sub delivers one order twice. How does your table still count it once?',
    ex: 'The subscriber is slow to answer, so the message comes again. Your load has to recognise an order it has already taken.',
    more: 'A guided, press-Next course on Google Cloud for data engineers: IAM and service accounts, Cloud Storage, BigQuery (tables, partitions, cost, SQL for pipelines), Pub/Sub, Dataflow and Apache Beam, Dataproc and Spark, Composer and Airflow, Dataform, Datastream and transfers, Dataplex and policy tags, BigQuery ML and Vertex AI, monitoring, Terraform and Cloud Build. Real tools ran on one machine: the Storage client on an emulator, signed URLs, BigQuery SQL in DuckDB, Beam, Airflow, Dataform, Spark and Checkov. Nothing ran on Google Cloud, and the screens say what is a stand-in. Interview questions for junior and senior roles.'
  },
  'databricks': {
    desc: 'Databricks in short lessons: Spark, Delta Lake, file layout, streaming, Unity Catalog, jobs and cost, with interview questions. Free.',
    q: 'Two jobs change the same table at the same moment. What happens?',
    ex: 'Both read the same version. One commits first, and Delta checks whether the second change still fits before it lets it in.',
    more: 'A guided, press-Next course on Databricks and Azure Databricks for data engineers: the platform, Spark, Delta Lake, medallion pipelines and streaming, Unity Catalog, declarative pipelines, jobs, cost and tuning, bundles and CI, and Azure security. Spark and Delta Lake output was recorded from the real open-source engines. Interview questions for junior and senior roles.'
  },
  'snowflake': {
    desc: 'Snowflake from the first query: warehouses, loading, pipelines, slow queries, security and cost, with interview questions. Free.',
    q: 'Your query is slow. Is the warehouse too small, or is it reading too much?',
    ex: 'A report asks for one day of orders and reads every micro-partition. A bigger warehouse may finish sooner, but it still reads all of that data.',
    more: 'A guided, press-Next Snowflake course for data engineers: architecture, loading, SQL, Time Travel, pipelines, performance, security, cost and CI/CD, with exercises and interview questions for junior and senior roles.'
  },
  'fabric': {
    desc: 'Microsoft Fabric for data engineers: OneLake, Delta tables, notebooks, the Warehouse, Direct Lake and pipelines. Free, no account.',
    q: 'You run the same load twice. Does the table stay right?',
    ex: 'A file of orders arrives again. A merge on the order id leaves one row for each order, and a plain append leaves two.',
    more: 'A guided, press-Next course on Microsoft Fabric for data engineers: what Fabric is and how its capacity works, OneLake and Delta tables, notebooks and Spark, loading with idempotent merges, schema rules and table maintenance, the Warehouse and the SQL analytics endpoint, pipelines, real-time data, Direct Lake, and governance, deployment and cost. The Delta Lake behavior was recorded on real Apache Spark. Fabric itself did not run, and every screen says what is recorded and what is from documentation.'
  },
  'snowflake-dbt': {
    desc: 'Use dbt on Snowflake with confidence: incremental models, warehouses and cost, environments, roles and recovery. Free, with questions.',
    q: 'You run an incremental model again. Why did yesterday appear twice?',
    ex: 'An append strategy adds whatever the query returns. A merge on a key updates the rows that are already there.',
    more: 'A guided, press-Next course on running dbt on Snowflake: connecting, what dbt builds, incremental models and dynamic tables, cost, environments and clones, security, recovery and orchestration, with the SQL that dbt really generates and interview questions for junior and senior roles.'
  },
  'table-formats': {
    desc: 'Apache Iceberg and Delta Lake explained with real files: logs, snapshots, deletes, schema changes and two writers at once. Free.',
    q: 'Why is a folder of Parquet files not a table?',
    ex: 'A job stops halfway through writing. A reader that lists the folder sees half of the new data and has no way to know.',
    more: 'A guided, press-Next course on open table formats: open the files that Apache Iceberg and Delta Lake write, follow the pointers, replay the log, change rows and schemas, keep a table healthy, break a commit with two writers, and choose a format. Real PyIceberg and delta-rs runs on made-up Brewline orders.'
  },
  'spark': {
    desc: 'Apache Spark for data engineers: lazy plans, shuffles, joins, skew, memory, files and streaming, with interview questions. Free.',
    q: 'Why does one task run long after all the others have finished?',
    ex: 'One store id covers most of the rows, so the join sends them all to one task.',
    more: 'A guided, press-Next course on Apache Spark for data engineers: the plan that Spark builds, partitions, shuffles and joins, skew and adaptive execution, memory and caching, file layout, Spark SQL and ANSI mode, Python and UDFs, Structured Streaming, Delta Lake, tests, spark-submit and debugging from the event log. Run on a real Spark 4.0.1.'
  },
  'kafka': {
    desc: 'Apache Kafka for data engineers: partitions, producers, consumer groups, delivery guarantees, Connect and CDC, with questions. Free.',
    q: 'Kafka said the record was saved. Can it still be lost?',
    ex: 'A producer waits for the leader only. The leader stops before a follower has copied the record, and the record is gone.',
    more: 'A guided, press-Next course on Apache Kafka for data engineers: the log on disk, topics, partitions and keys, producers, replication and failure, consumer groups and rebalances, delivery guarantees and transactions, retention and compaction, Kafka Connect, change data capture with Debezium, schemas, Kafka Streams, security and operations. Run on a real Apache Kafka 4.4.0.'
  },
  'flink': {
    desc: 'Apache Flink basics: Flink SQL, event time, watermarks, windows, state, checkpoints and recovery, with interview questions. Free.',
    q: 'Why does your window never produce a result?',
    ex: 'A window closes when the watermark passes its end. If no newer event arrives, the watermark stands still and the total never appears.',
    more: 'A guided, press-Next course on the basics of Apache Flink for data engineers: the cluster and the job graph, Flink SQL and the changelog, event time, watermarks and windows, state, checkpoints and recovery, savepoints, connectors and change data capture, joins and state that grows, the DataStream API, backpressure and deployment. Run on a real Apache Flink 2.2.1.'
  },
  'dbt': {
    desc: 'Learn dbt: models, sources, tests, incremental loads, snapshots, docs and CI, with interview questions and sample answers. Free.',
    q: 'How do you stop a bad row before it reaches a dashboard?',
    ex: 'An order arrives with no store id. With dbt build, a not_null test on that column stops the models downstream from being rebuilt.',
    more: 'A guided, press-Next dbt course for data engineers: models, sources, tests, incremental models, snapshots, Jinja, docs, CI/CD and slim CI, with real command output and interview questions for junior and senior roles.'
  },
  'airflow': {
    desc: 'Apache Airflow 3 for data engineers: DAGs, schedules, safe reruns, XCom, retries, sensors and operations, with questions. Free.',
    q: 'A task fails and runs again. Does your table now hold the day twice?',
    ex: 'The load inserted half of the rows before it failed. The retry inserts all of them again unless the task replaces the whole day.',
    more: 'A guided, press-Next course on Apache Airflow for data engineers: DAGs and tasks, schedules, logical dates and data intervals, idempotent loads, XCom, dynamic task mapping and assets, retries and trigger rules, sensors and deferrable operators, pools and executors, connections and secrets, testing, operating, deploying, and the patterns and mistakes that interviews ask about. Recorded from Apache Airflow 3.4.0.'
  },
  'dagster-prefect': {
    desc: 'Dagster and Prefect side by side: assets, partitions, sensors, checks, flows, retries and how to choose, with real runs. Free.',
    q: 'A sensor crashes just after it asks for a run. Is the same file loaded twice?',
    ex: 'The file name is the run key, and Dagster starts at most one run for each key.',
    more: 'A guided, press-Next course on Dagster and Prefect for data engineers: run one nightly orders job as Dagster assets and as Prefect flows, and watch selection, partitions, schedules, sensors, backfills, checks, retries, caches and a deployment do real things. Real Dagster 1.13 and Prefect 3.9 runs on made-up Brewline orders.'
  },
  'ingestion': {
    desc: 'Data ingestion explained: incremental loads, schema drift, Airbyte, Fivetran, backfills and monitoring, with interview questions. Free.',
    q: 'Your sync reads rows changed since the last run. Which changes can it miss?',
    ex: 'A customer row is deleted in the source. A cursor on the last update time never sees it, so your copy keeps the customer.',
    more: 'A guided, press-Next course on data ingestion for data engineers: what a connector does, full and incremental loads, deletes and silent updates, schema drift and contracts, the Airbyte protocol, Fivetran pricing and the choice between buying and building. Recorded on dlt and the Airbyte Faker connector.'
  },
  'modeling': {
    desc: 'Data modeling practice: grain, star schemas, joins that multiply rows, slowly changing dimensions and fact tables. Free, with answers.',
    q: 'Why does revenue go up when you join one more table?',
    ex: 'An order has one row and two payments. Join them and the order amount appears twice.',
    more: 'A guided, press-Next course on data modeling for data engineers: grain, facts and dimensions, a star schema, joins that count too much, slowly changing dimensions, snapshots and late data, time zones, Data Vault, one big table, and tests of a model. Recorded in real DuckDB.'
  },
  'quality': {
    desc: 'Data quality and governance: checks, pipeline gates, data contracts, lineage and personal data, with worked examples. Free.',
    q: 'Every check passes and a number is still wrong. What can a check not see?',
    ex: 'Each row looks valid on its own, yet a whole store is missing from the file.',
    more: 'A guided, press-Next course on data quality and governance for data engineers: the six dimensions of data quality, checks in a pipeline, a quarantine table and a circuit breaker, volume, freshness and drift checks, data contracts and schema change, column lineage and OpenLineage events, personal data, tokens, k-anonymity and erasure. Recorded in real DuckDB, jsonschema and sqlglot.'
  },
  'migration': {
    desc: 'Data migration practice: read a legacy extract, map and load it, reconcile the copy and cut over with a way back. Free.',
    q: 'The old table and the new one have the same row count. Is the copy right?',
    ex: 'One row was lost and another was loaded twice. The counts still match, and a comparison row by row does not.',
    more: 'A guided, press-Next course on data migration and reconciliation for data engineers: reading a legacy extract (encoding, quotes, German dates and numbers, local time), a signed mapping, a batch load that a rerun cannot double, a ledger for every source row, four reconciliation checks against a source side written on its own, change feed catch-up, the dual run and the cutover plan. Recorded in real DuckDB and Python.'
  },
  'system-design': {
    desc: 'Data system design practice: size the problem, choose batch or streaming, store and serve it, and make it safe to rerun. Free.',
    q: 'Orders arrive two days late. What do you tell the person who reads the report?',
    ex: 'Start by asking how fresh the number has to be. The answer decides between a nightly rebuild and a stream that corrects itself.',
    more: 'A guided, press-Next course on system design for data engineers: ask the questions, size the traffic, choose batch or stream, store and serve the data, make it correct and repeatable, run it and pay for it. Real DuckDB, Parquet and Avro runs on made-up Brewline app events, and four full designs to defend in an interview.'
  },
  'ai': {
    desc: 'AI data engineering: chunking, vector search, RAG pipelines, evaluation, agents, MCP and safety, with interview questions. Free.',
    q: 'Your assistant has the right document and still answers wrongly. Why?',
    ex: 'The cut between two chunks fell between a rule and its exception, so the search returned only the rule.',
    more: 'A guided, press-Next course on AI data engineering and agentic AI: documents in, parsing, chunking, embeddings and vector search, RAG pipelines you can run twice, retrieval evaluation, model APIs in pipelines, agent loops with LangGraph, tools and the Model Context Protocol, state and approvals, traces, prompt injection and access control, shipping and cost, and data for fine-tuning. Parsers, MinHash, FAISS, pgvector, SDK retries, an MCP server and client, a SQL guard and agent traces were run for real. No language model was used, and the screens say what is a stand-in. Interview questions for junior and senior roles.'
  },
  'python': {
    desc: 'Python for data engineers: files, memory, dates, retries, APIs, pandas, Polars, tests and packaging, with interview questions. Free.',
    q: 'Can your script read a file that is bigger than the memory of your laptop?',
    ex: 'Reading the whole file fails. A generator that handles one row at a time needs little memory at any file size.',
    more: 'A guided, press-Next course on Python for data engineers: environments, data structures, generators, files and formats, dates and money, retries and idempotency, APIs and databases, pandas, Polars and DuckDB, speed and memory, types and validation, tests, shipping and pipeline design. Brewline coffee retailer scenario, three paths, recorded output.'
  },
  'sql': {
    desc: 'SQL for data engineers: joins, fan-out, NULL, window functions, transactions and query plans, with interview questions. Free.',
    q: 'Why does a join double your total?',
    ex: 'One order with two payments becomes two rows after the join, and SUM counts the order amount in both.',
    more: 'A guided, press-Next course on SQL for data engineers: how a query runs, NULLs, joins and fan-out, aggregation, subqueries and CTEs, window functions, dates and JSON, patterns, changing data, transactions, indexes and query plans, modelling, dialects and data checks. Every result was run for real on DuckDB, PostgreSQL and SQLite.'
  },
  'scala': {
    desc: 'Scala for data engineers: builds, case classes, collections, errors as values and typed Spark, with interview questions. Free.',
    q: 'You mistype a column name. Do you find out when you compile or when the job runs?',
    ex: 'A column name in a string is checked only at run time. A field of a typed Dataset is checked by the compiler.',
    more: 'A guided, press-Next course on Scala for data engineers: building and running a program, the Scala version that breaks a library, case classes and pattern matching, collections that are lazy or strict, errors as values, and typed Spark with closures that cannot be sent. Recorded on the real Scala 2.13 compiler, the JDK and local Spark 4.0.1.'
  },
  'java': {
    desc: 'Java for data engineers: Maven, records, streams, money and time, memory, JDBC and threads, with interview questions. Free.',
    q: 'Why is 0.1 + 0.2 not exactly 0.3, and what do you use for money?',
    ex: 'A double cannot hold 0.1 exactly. BigDecimal keeps every cent, if you create it from text.',
    more: 'A guided, press-Next course on Java for data engineers: building and running a program, Maven and the dependency conflicts that break a job, records, streams and lambdas, money with BigDecimal and time with java.time, reading a big file without running out of heap, JDBC and tests, and threads. Every output was recorded from the real JDK 21 and Maven. Spark, Kafka and a database server did not run, and every screen says which is which.'
  },
  'docker': {
    desc: 'Docker for data engineers: images, layers, volumes, networks, Compose and secrets, with real runs and interview questions. Free.',
    q: 'Why can your loader not reach the database at localhost?',
    ex: 'Inside a container, localhost means that container. The database runs in another one, so you connect by its service name.',
    more: 'A guided, press-Next course on Docker for data engineers: images and containers, layers and the build cache, small images, data and volumes, networks, Compose, jobs that run for a while, registries and tags, and security. Every output was recorded from a real Docker Engine with a small Brewline loader job and a real Postgres. Docker Desktop, other container runtimes and cloud registries did not run, and every screen says which is which.'
  },
  'kubernetes': {
    desc: 'Kubernetes for data engineers: pods, rollouts, services, secrets, storage, cron jobs and resources, with interview questions. Free.',
    q: 'A pod restarts again and again. How do you find the reason?',
    ex: 'CrashLoopBackOff tells you that it restarts and nothing about why. The logs of the previous run and the pod events usually do.',
    more: 'A guided, press-Next course on Kubernetes for data engineers: pods and what the cluster does with them, pods that fail, deployments and rollouts, services and names, configuration and secrets, storage and a database, jobs and cron jobs, probes, resources and shutdown, and access. Every output was recorded from a real Kubernetes cluster (k3s, one node) with a small Brewline loader job and a real Postgres. Managed clusters, Helm, operators and autoscaling did not run, and every screen says which is which.'
  },
  'terraform': {
    desc: 'Terraform for data engineers: plan, state, drift, moved and import, modules, tests and safe releases, with questions. Free.',
    q: 'You rename a resource in the code. Will Terraform move it, or destroy it and build a new one?',
    ex: 'To Terraform a new name looks like one resource removed and another added. A moved block tells it that they are the same one.',
    more: 'A guided, press-Next course on Terraform for data engineers: build a small data lake as code, read real plans, share state with a lock, keep passwords out of state, rename and import without losing data, and write a gate that stops a risky plan. Real Terraform 1.17 runs against an AWS emulator.'
  },
  'git': {
    desc: 'Git for data engineers: branches, merges, conflicts, undo, bisect, large files and leaked keys, with interview questions. Free.',
    q: 'You committed a key and pushed it. Is deleting the file enough?',
    ex: 'The next commit no longer has the file, but the history still does. Change the key first, then clean up.',
    more: 'A guided, press-Next course on Git for data engineers: commits and the three areas, branches, merge and rebase, conflicts, undoing mistakes, remotes and pushes that are refused, history as a tool (bisect, blame, stash, worktrees), data in a repository (size, secrets, notebooks, LFS), hooks, tags and CI, and how Git stores things. Every output was recorded from real Git 2.43 on throwaway repositories with fixed authors and dates. Hosted platforms and their pull requests did not run, and every screen says which is which.'
  },
  'postgresql': {
    desc: 'PostgreSQL for data engineers: vacuum and bloat, the write-ahead log, COPY, indexes, partitions and backups. Free, with questions.',
    q: 'Why does a table keep growing when you only update rows?',
    ex: 'An update writes a new version of the row. The old one stays until vacuum can free it, and one long transaction can stop that.',
    more: 'A guided, press-Next course on PostgreSQL for data engineers: the server and its files, row versions and vacuum, the write-ahead log and crash recovery, loading with COPY and idempotent upserts, indexes and statistics for big tables, partitions and retention, replication and change data capture, backups and point-in-time recovery, and roles and settings. Every output was recorded from real PostgreSQL 16 servers. Managed services and extensions beyond the contrib set did not run, and every screen says which is which.'
  },
  'mongodb': {
    desc: 'MongoDB for data engineers: documents, the aggregation pipeline, indexes, validation and change streams, with questions. Free.',
    q: 'Why did your revenue total grow after you unwound the items array?',
    ex: 'Unwind makes one document for each item, and each copy still carries the total of the whole order.',
    more: 'A short, guided, press-Next course on MongoDB for data engineers: documents and the shapes that surprise you, the aggregation pipeline, indexes and explain, schema validation, idempotent writes, transactions and change streams. Recorded on a real mongod 8.0.'
  },
  'bi': {
    desc: 'Power BI, Tableau and Looker for data engineers: grain, joins that multiply, import or live, measures and refresh. Free.',
    q: 'Why does the dashboard show a bigger total than the table behind it?',
    ex: 'The model joins orders to payments. An order paid in two parts is counted twice in every chart built on that join.',
    more: 'A guided, press-Next course on Power BI, Tableau and Looker for data engineers: the model behind a dashboard, where the query runs, measures and the semantic layer, refresh and freshness, performance, row-level security, and the model as files in Git. Query results, a Tableau extract, a LookML project and a data source file were run with open tools. The three products themselves did not run, and every screen says which is which.'
  },
  'project-elt': {
    desc: 'Build a small data platform for your portfolio: dlt, DuckDB, dbt and Airflow, with tests, a quality gate and a failure drill. Free.',
    q: 'The load for day 3 fails. What do your readers see while you fix it?',
    ex: 'Day 3 holds a product with no price. The gate fails the run, so readers keep day 2: old, and still correct.',
    more: 'A guided walkthrough of a full ELT project: dlt, DuckDB, dbt and Airflow, with tests, a quality gate, a failure drill and a backfill, all run for real. Includes the repository and the interview talk track.'
  },
  'project-lakehouse': {
    desc: 'Build a lakehouse project for your portfolio with Spark and Delta Lake: bronze, silver, gold, a gate, a replay and a late event. Free.',
    q: 'A new field arrives that nobody announced. Does your pipeline break, drop it or keep it?',
    ex: 'On day 3 the source starts to send a coupon code. Bronze keeps the raw record, so you can add the column later from data you already have.',
    more: 'A guided walkthrough of a medallion lakehouse on Spark and Delta Lake: raw bronze, a silver layer that validates and merges, a quarantine, gold tables, a quality gate, a replay, a late event and schema drift, all run for real. Includes the repository and the interview talk track.'
  },
  'project-cdc': {
    desc: 'Build a change data capture project for your portfolio: PostgreSQL, Debezium, Kafka, Spark streaming and Delta Lake. Free.',
    q: 'An older change arrives after a newer one. Which value should the table keep?',
    ex: 'Apply a change only when its log position is newer than the one the row already has.',
    more: 'A guided walkthrough of a change data capture pipeline: PostgreSQL logical decoding, Debezium on Kafka Connect, Kafka, Spark Structured Streaming and Delta Lake, with an ordered merge, soft deletes, a gate against the source, a replayed batch and a stopped connector, all run for real. Includes the repository and the interview talk track.'
  }
};
