# TTP CRM — PostgreSQL + Citus

Read START_HERE.md for Windows startup. This edition replaces YugabyteDB with actual PostgreSQL plus the Citus extension. The official pinned image `citusdata/citus:14.2.0` uses PostgreSQL 18.4. The existing React CRM, demo login, empty new accounts, owner isolation, bounded pagination and Gemini features remain.

## Distributed layout

The application connects **only to the coordinator**, using `DATABASE_URL` in backend/.env. Do not point the API at worker ports or round-robin between independent databases. Worker connections, query routing, shard metadata and distributed commit are managed by Citus.

There are three workers. Leads, contacts, tasks, notes and demonstration markers each have 12 owner-hash shards, colocated by owner UUID. Composite primary keys include `(owner_id,id)`, as required for distributed uniqueness. Related tasks/notes use composite foreign keys to the same owner's colocated leads/contacts. Users and the small load-fixture registry are reference tables: their rows are consistently replicated to all workers by Citus. Users' emails keep global uniqueness.

The initial schema is bootstrapped transactionally before serving HTTP. Failures roll back the migration; its checksum is stored. Do not edit an applied migration. `AUTO_REGISTER_WORKERS=true` is local-demo bootstrap only; it sets the coordinator's Docker hostname and registers worker1/2/3. Schema/index creation belongs in an offline bootstrap/release migration, not a request handler.

Transactions use PostgreSQL READ COMMITTED with explicit row locks, foreign keys and Citus distributed commit. Global serializable semantics and Raft consensus are not claimed. The demo seed uses a transaction-scoped coordinator advisory lock so multiple APIs do not seed it twice.

## Run and inspect

Follow START_HERE.md. Docker services are coordinator and worker1/2/3. Their named volumes preserve data. Only localhost ports 5432–5435 are published. The API uses localhost:5432; workers are for inspection, not independent app connections. The root `.env` and backend `.env` include matching generated local database passwords. Gemini's key is blank.

In backend:

```powershell
npm.cmd run db:status
npm.cmd run db:verify
npm.cmd test
```

`db:status` prints live catalog worker entries, shard counts and physical lead shard placements. `db:verify` queries physical shard row counts on workers via `run_command_on_shards`, rather than pretending that several coordinator queries prove distribution. A newly created workspace may live entirely on one shard; multiple owners distribute across workers.

The optional `npm.cmd run db:failure` command stops worker1, inspects node health, and restarts it in `finally`. **It demonstrates an outage, not transparent failover.** There is one placement per data shard in this demo. A worker outage makes its shards unavailable; reference-table writes can also be affected. Losing the coordinator interrupts the application. Production requires PostgreSQL streaming standbys, managed/fenced promotion, coordinator HA and tested backups/restores on separate failure domains. Do not claim the former database's RF=3 availability behavior for this version.

## Optional API replicas

First initialize the schema with the host backend. Stop that backend to free port 8000, then in the root:

```powershell
docker compose --profile scale up -d --build
```

Nginx balances three API containers against the same coordinator. Each has a bounded 12-connection pool (36 total); host mode also uses 36. This local profile was not executed in this environment. It is not production ingress. Process-local rate limits need a shared/gateway limiter in production.

## Load test

With the backend running, in backend:

```powershell
npm.cmd run load:seed
$env:LOAD_RATE="600"
$env:LOAD_SECONDS="300"
npm.cmd run load:test
```

This generates separately tagged synthetic accounts and actual authenticated CRUD/aggregate requests, excluding Gemini/health/login traffic. It records successful RPS, drops, error rate, latency and criteria under backend/load-results. The default warm-up is 10 seconds, explicitly excluded from results. No old database benchmark files are included. See CAPACITY.md for validation status.

## AI and data

Demo account: abcd@gmail.com / umair@basha. Only that account is seeded. New accounts start empty. The initial seed is idempotent and does not refill deletions. Existing external databases are not imported by this edition. Configure Gemini only in backend/.env; never in frontend variables. The SQL conversion does not increase Gemini quota or provider availability.

## Checks, security and stop

Frontend: `npm.cmd run lint`, `npm.cmd run build`. Backend: `npm.cmd test` against the running local Citus cluster. Integration tests create unique fixture accounts and remove their own records; do not run them against production.

The Docker database network uses SCRAM password authentication; node-to-node connections use the same local demonstration superuser. This is an isolated localhost classroom configuration, not a production service: enable TLS, restrict application roles, move bootstrap privileges out of API startup, configure verified DB_SSL_CA and strong credentials, use separate machines and test recovery before hosting. PostgreSQL's worker connection/2PC budgets and prepared transactions must be monitored and sized for the deployed concurrency. `NODE_ENV=production` refuses insecure remote DB setup, but setting that variable alone does not provision a secure cluster.

`npm.cmd run db:stop` in backend stops databases and retains volumes. Do not use `docker compose down -v` unless you intend to permanently erase this new cluster's data.

If port 5432 is occupied by another PostgreSQL installation, stop the conflicting service for the demo or change only the coordinator's published host port and backend DATABASE_URL to an unused port. Internal worker/coordinator ports stay 5432. If a worker won't authenticate after changing passwords on existing volumes, PostgreSQL initialization variables do not reset existing roles; update roles deliberately rather than deleting data.

Sources: https://github.com/citusdata/docker ; https://docs.citusdata.com/en/v13.0/develop/reference_ddl.html
