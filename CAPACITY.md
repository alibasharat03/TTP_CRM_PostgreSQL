# PostgreSQL capacity: not yet certified

50 million requests/day requires 578.70 successful requests/second continuously, with additional headroom for peaks. The previous YugabyteDB benchmark is not evidence for this different PostgreSQL/Citus topology and has been removed from this edition.

The included harness measures real authenticated paginated lead reads (70%), SQL analytics (15%), contact reads (10%) and lead writes (5%). Health/cache/AI/login requests are excluded. It reports all HTTP/network errors and generator drops, plus latency. A short-baseline PASS requires at least 300 measured seconds, at least 578.70 successful RPS, at most 1% errors, p95 <=1000ms and no drops. It still does not establish a 24-hour production SLA.

This urgent conversion includes source and setup validation, frontend lint/build and JavaScript syntax checks. A live PostgreSQL+Citus cluster, integration suite, Docker/Windows runtime and PostgreSQL load benchmark have not been executed here. Run the included tests before presentation/deployment. No live Gemini success is claimed.

This four-node local demo has one placement per data shard. It distributes tenants horizontally, but does not supply automatic worker or coordinator failover. Production needs PostgreSQL standbys, a fenced promotion mechanism, coordinator HA, TLS/authentication, restricted database roles, separate failure domains, shared limits, backups/restores and operational monitoring.

Before claiming 50M/day, test a production-like cluster with realistic tenant skew and growing data, a separate generator, network/TLS latency, peak traffic and node recovery. Perform a 24-hour soak. Measure prepared-transaction usage, coordinator/worker connections and CPU, shard distribution, query plans, disk latency and replication. A 3x average-rate peak would require about 1,736 successful RPS. Arbitrary pool/rate settings do not prove capacity.
