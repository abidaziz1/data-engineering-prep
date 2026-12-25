/* The learning paths. Each step names a tutorial (its folder name), the path to take in it, and why it is at this place.
   first is the small goal of a path: one screen, about min minutes, and what you can do after it.
   dev/library-test.js checks that every tutorial exists and that no tutorial appears twice in one path. */
(function () {
  'use strict';
  var PATHS = window.PATHS = [
    {
      id: 'foundations', title: 'Foundations in a few weeks',
      who: 'For a first data engineering role, or a switch from analytics or software. You start with one table and one wrong number.',
      first: { c: 'sales-report', s: 'm1-see', min: 20, text: 'Make a sales total 127.00, and say in one sentence why it was wrong.' },
      steps: [
        { c: 'sales-report', t: 'junior', why: 'A sales table, an order that repeats, a fix and a proof. No experience needed.' },
        { c: 'sql', t: 'junior', why: 'You fixed one query. Now learn the language: it is the one skill that every posting asks for.' },
        { c: 'git', t: 'junior', why: 'You have a fix worth saving. Git keeps it, and shows your team what changed.' },
        { c: 'python', t: 'junior', why: 'Scripts, files, tests and the standard library.' },
        { c: 'postgresql', t: 'junior', why: 'A real database, with plans, indexes and locks.' },
        { c: 'modeling', t: 'junior', why: 'What one row means, and how to design tables so that a join cannot double a total.' },
        { c: 'quality', t: 'junior', why: 'Six ways data can be wrong, a few checks in SQL, and the habit of counting before and after.' },
        { c: 'docker', t: 'junior', why: 'Run the same thing on every machine.' },
        { c: 'airflow', t: 'junior', why: 'Your first scheduled pipeline.' },
        { c: 'system-design', t: 'junior', why: 'Turn events a day into events a second, and pick batch or stream for a reason.' }
      ]
    },
    {
      id: 'snowflake', title: 'Analytics engineer on Snowflake and dbt',
      who: 'For roles that build and test the tables that analysts and dashboards read, on a cloud warehouse.',
      first: { c: 'dbt', s: 'm4-fanout', min: 5, text: 'Stop a join in dbt from doubling the revenue, and name the test that catches it.' },
      steps: [
        { c: 'sql', t: 'senior', why: 'Every posting asks for SQL. Windows, plans and the loading patterns come first.' },
        { c: 'modeling', t: 'senior', why: 'Grain, a star, joins that double a total and a dimension that keeps history: the models that dbt builds.' },
        { c: 'snowflake', t: 'senior', why: 'The warehouse itself: storage, virtual warehouses, cost and access.' },
        { c: 'dbt', t: 'senior', why: 'Models, tests and incremental builds.' },
        { c: 'snowflake-dbt', t: 'senior', why: 'The decisions that only appear when the two meet.' },
        { c: 'quality', t: 'senior', why: 'Checks, a gate, a contract and lineage: what you build around the models so that a wrong number is caught before a dashboard shows it.' },
        { c: 'migration', t: 'senior', why: 'Moving a legacy system into the warehouse: a load that a rerun cannot double, four checks that prove the copy, and the switch.' },
        { c: 'airflow', t: 'junior', why: 'Schedule the build, and know what a retry does.' },
        { c: 'dagster-prefect', t: 'junior', why: 'The other two orchestrators that teams use for the build: assets and partitions in Dagster, flows and retries in Prefect, and how to choose against Airflow.' },
        { c: 'bi', t: 'junior', why: 'What a dashboard needs from your tables.' },
        { c: 'project-elt', t: 'senior', why: 'One whole pipeline that you can defend in a review.' }
      ]
    },
    {
      id: 'lakehouse', title: 'Lakehouse engineer on Spark and Databricks',
      who: 'For roles on a Databricks or Spark platform: files, Delta tables and large batch and streaming jobs.',
      first: { c: 'databricks', s: 'm3-lab', min: 5, text: 'Replay the log of one Delta table, and say which files a reader opens.' },
      steps: [
        { c: 'sql', t: 'junior', why: 'You read and write SQL in every notebook.' },
        { c: 'python', t: 'senior', why: 'PySpark is Python first, so the language comes before the engine.' },
        { c: 'spark', t: 'senior', why: 'How a query runs, why it is slow, and what a shuffle costs.' },
        { c: 'databricks', t: 'senior', why: 'Delta Lake, Unity Catalog, jobs and the bill.' },
        { c: 'table-formats', t: 'senior', why: 'The files under a Delta or Iceberg table: the log, the pointers, small files, a real erase and two writers on one table.' },
        { c: 'kafka', t: 'junior', why: 'Most streaming inputs are a Kafka topic.' },
        { c: 'quality', t: 'junior', why: 'Checks, a table for rejected rows and a gate: the ideas behind a silver layer.' },
        { c: 'system-design', t: 'senior', why: 'File sizes, folders, a sort order and a key that is too busy: how a lake table is laid out before an engine reads it.' },
        { c: 'project-lakehouse', t: 'senior', why: 'A medallion lakehouse that validates, quarantines and merges.' }
      ]
    },
    {
      id: 'streaming', title: 'Streaming and change data capture',
      who: 'For roles where data arrives as events and the lake has to follow the source database.',
      first: { c: 'kafka', s: 'm7-lab', min: 5, text: 'Stop a Kafka consumer at the worst moment, and count what is lost or repeated.' },
      steps: [
        { c: 'kafka', t: 'senior', why: 'Topics, partitions, offsets, delivery guarantees and lag.' },
        { c: 'flink', t: 'senior', why: 'State, windows and event time.' },
        { c: 'postgresql', t: 'junior', why: 'The source database of most change data capture pipelines.' },
        { c: 'ingestion', t: 'senior', why: 'Incremental loads, deletes that stay and silent updates.' },
        { c: 'system-design', t: 'senior', why: 'Events a second and a peak, a consumer that falls behind, late events and a crash at every point: the questions of a design round.' },
        { c: 'project-cdc', t: 'senior', why: 'Debezium, Kafka and a Spark merge into Delta Lake, end to end.' }
      ]
    },
    {
      id: 'aws', title: 'Data engineer on AWS',
      who: 'For roles in an AWS shop: S3, Glue, Athena, Redshift and Kinesis.',
      first: { c: 'aws', s: 'm5-lab', min: 5, text: 'Make one Athena query read less, and see what that saves.' },
      steps: [
        { c: 'sql', t: 'junior', why: 'Athena and Redshift are SQL engines.' },
        { c: 'python', t: 'junior', why: 'Glue jobs and Lambda functions are Python.' },
        { c: 'aws', t: 'senior', why: 'S3, IAM, Glue, Athena, Redshift, Kinesis and what each one bills.' },
        { c: 'table-formats', t: 'junior', why: 'A table on S3 is files plus a commit. Open the files of an Iceberg table and of a Delta table.' },
        { c: 'migration', t: 'senior', why: 'The move onto AWS: a mapping that three teams sign, a load you can rerun, reconciliation and a cutover with a way back.' },
        { c: 'airflow', t: 'senior', why: 'Orchestration, whether you use MWAA or run it yourself.' },
        { c: 'dagster-prefect', t: 'junior', why: 'MWAA is managed Airflow. Dagster and Prefect run the same kind of job with other ideas: assets and partitions, flows and states.' },
        { c: 'spark', t: 'junior', why: 'Glue and EMR run Spark.' },
        { c: 'project-elt', t: 'junior', why: 'A complete pipeline to read before you build your own.' }
      ]
    },
    {
      id: 'azure', title: 'Data engineer on Azure and Fabric',
      who: 'For roles in a Microsoft shop: ADLS, Data Factory, Synapse, Fabric and Azure Databricks.',
      first: { c: 'azure', s: 'm5-wm-lab', min: 5, text: 'Choose a way to load new orders that loses none of them.' },
      steps: [
        { c: 'sql', t: 'junior', why: 'T-SQL and Spark SQL both start from the same ideas.' },
        { c: 'python', t: 'junior', why: 'Notebooks and Functions are Python.' },
        { c: 'azure', t: 'senior', why: 'Storage accounts, identity, Data Factory, Synapse, Event Hubs and the bill.' },
        { c: 'fabric', t: 'senior', why: 'OneLake, lakehouses, warehouses and capacity.' },
        { c: 'table-formats', t: 'junior', why: 'A lakehouse table in Fabric or Azure Databricks is a Delta table: open its log and replay it.' },
        { c: 'migration', t: 'senior', why: 'The move from an old system onto Azure: the extract, the load, four checks and the switch-off date.' },
        { c: 'databricks', t: 'junior', why: 'Azure Databricks is common next to Fabric.' },
        { c: 'git', t: 'junior', why: 'Pull requests and CI for the pipelines.' }
      ]
    },
    {
      id: 'gcp', title: 'Data engineer on Google Cloud',
      who: 'For roles on BigQuery, Pub/Sub and Dataflow.',
      first: { c: 'gcp', s: 'm5-bytes', min: 5, text: 'Predict how many bytes a BigQuery query reads, then make it read less.' },
      steps: [
        { c: 'sql', t: 'junior', why: 'BigQuery is SQL first.' },
        { c: 'python', t: 'junior', why: 'Beam and Composer are Python.' },
        { c: 'gcp', t: 'senior', why: 'BigQuery cost and design, Pub/Sub, Dataflow, Composer and IAM.' },
        { c: 'migration', t: 'senior', why: 'The move from an old database onto BigQuery: what the extract hides, how to prove the copy, and the cutover.' },
        { c: 'dbt', t: 'junior', why: 'Most BigQuery teams model with dbt or Dataform.' },
        { c: 'airflow', t: 'senior', why: 'Composer is managed Airflow.' }
      ]
    },
    {
      id: 'jvm', title: 'Data engineer on the JVM',
      who: 'For roles where the pipelines are written in Java or Scala.',
      first: { c: 'java', s: 'm3-lab', min: 5, text: 'Add prices in Java without losing a cent.' },
      steps: [
        { c: 'java', t: 'senior', why: 'Collections, concurrency, memory and the habits that production Java needs.' },
        { c: 'scala', t: 'junior', why: 'The language of Spark and many Kafka stream jobs.' },
        { c: 'spark', t: 'senior', why: 'The engine, from the API down to the plan.' },
        { c: 'kafka', t: 'senior', why: 'Producers, consumers, delivery guarantees and lag.' },
        { c: 'flink', t: 'senior', why: 'Stateful stream processing on the JVM.' },
        { c: 'kubernetes', t: 'junior', why: 'Where the jobs run.' },
        { c: 'terraform', t: 'junior', why: 'The buckets, roles and clusters those jobs need, written as code and reviewed before anything changes.' }
      ]
    },
    {
      id: 'ai', title: 'AI data engineering',
      who: 'For roles that prepare data for models, build retrieval and run agents in production.',
      first: { c: 'ai', s: 'm6-rank-lab', min: 5, text: 'Score a search on fixed examples. It needs no model and costs nothing.' },
      steps: [
        { c: 'python', t: 'senior', why: 'The language of every AI pipeline.' },
        { c: 'sql', t: 'junior', why: 'The data you retrieve still lives in tables.' },
        { c: 'ai', t: 'senior', why: 'Embeddings, retrieval, evaluation, cost and agents.' },
        { c: 'docker', t: 'junior', why: 'Package and ship the service.' },
        { c: 'airflow', t: 'junior', why: 'Refresh the index on a schedule.' }
      ]
    }
  ];

  var LIB = window.LIB, X = window.LIBX, LAB_ESC = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var root = document.getElementById('paths');
  if (!LIB || !X || !root) { if (root) root.innerHTML = '<p class="msg err">The paths could not load shared/data/library.js.</p>'; return; }

  function render() {
    root.innerHTML = PATHS.map(function (p) {
      var secs = 0, seen = 0, total = 0, nextDone = false, items = '';
      var rows = p.steps.map(function (s) {
        var c = X.byId[s.c], st = X.state(c), pr = X.progress(c, s.t, st);
        secs += pr.track.sec; seen += pr.seen; total += pr.total;
        return { s: s, c: c, pr: pr };
      });
      rows.forEach(function (r) {
        var done = r.pr.pct >= X.DONE, isNext = !done && !nextDone;
        if (isNext) nextDone = true;
        var href = '../' + r.c.href + '?path=' + encodeURIComponent(r.s.t);
        items += '<li class="' + (done ? 'done' : isNext ? 'next' : '') + '"><a class="name" href="' + LAB_ESC(href) + '">' + LAB_ESC(r.c.short) + (isNext ? ' (Next)' : '') + '</a>' +
          '<span class="tm">' + LAB_ESC(r.pr.track.name) + ', about ' + X.hours(r.pr.track.sec) + '</span>' +
          '<span class="why">' + LAB_ESC(r.s.why) + '</span>' +
          (r.pr.seen ? '<span class="pr" title="' + r.pr.pct + '% of this path"><i style="width:' + r.pr.pct + '%"></i></span>' : '') + '</li>';
      });
      var weeks = Math.max(1, Math.round(secs / 3600 / 7));
      var pct = total ? Math.round(seen / total * 100) : 0;
      return '<section class="pathcard" id="' + LAB_ESC(p.id) + '"><h2>' + LAB_ESC(p.title) + '</h2><p class="for">' + LAB_ESC(p.who) + '</p>' +
        '<div class="meta"><span>' + p.steps.length + ' tutorials</span><span>about ' + X.hours(secs) + '</span><span>about ' + weeks + (weeks === 1 ? ' week' : ' weeks') + ' at an hour a day</span>' + (seen ? '<span>' + pct + '% done</span>' : '') + '</div>' +
        '<p class="first"><b>First goal, about ' + p.first.min + ' minutes:</b> <a href="' + LAB_ESC('../' + X.byId[p.first.c].href + '?path=junior#' + p.first.s + ':0') + '">' + LAB_ESC(p.first.text) + '</a></p>' +
        '<ol>' + items + '</ol></section>';
    }).join('');
  }
  render();
})();
