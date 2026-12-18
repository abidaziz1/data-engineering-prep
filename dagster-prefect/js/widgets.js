/* Dagster and Prefect labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what Dagster and Prefect printed when the programs of the course ran on the made-up Brewline orders.
   The Dagster daemon and web server, Dagster+, Prefect Cloud, Airflow, Docker and Kubernetes did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  LAB.W = LAB.W || {};
})();
