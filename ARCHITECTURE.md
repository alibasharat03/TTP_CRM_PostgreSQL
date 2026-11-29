# PostgreSQL Citus architecture

Browser -> Express API -> PostgreSQL coordinator -> owner-hash shards on worker1/2/3.

The coordinator and workers are actual PostgreSQL 18.4 processes with Citus 14.2.0 loaded as a PostgreSQL extension. The coordinator plans/routs SQL; it is not a load balancer between unrelated PostgreSQL databases. Every owner-scoped CRUD query includes owner_id so it can route to the colocated shard. The API's owner checks and composite relationships remain intact.

12 logical shards per distributed table are placed across three workers. Contacts, leads, tasks and notes are colocated by owner. A single workspace is not split across all workers. Users are a reference table replicated to all workers, retaining unique-email enforcement; this is suitable for a small identity registry, not an assertion of unlimited identity-write throughput. The load-fixture registry is also a reference table.

Primary keys for distributed tables include owner_id. Related task/note foreign keys include the same owner. Cursor pagination preserves microsecond timestamps and stable IDs, with maximum page size 500. Contains search and full-owner analytics still require larger-dataset tests.

Transactions use READ COMMITTED, row locks, foreign keys and Citus distributed commit. Demonstration seeding uses a PostgreSQL advisory transaction lock at the coordinator. Explicit deadlocks/serialization conflicts may retry; uncertain commits are not blindly replayed. No global serializable or exactly-once HTTP claim is made.

Node discovery and physical placement are returned from PostgreSQL/Citus metadata, never hardcoded as health. db:verify queries worker shard tables. This edition does not include data-shard replicas or automatic coordinator/worker promotion. Each failed worker's shards become unavailable until recovery. Separate PostgreSQL streaming replicas and an HA management mechanism are a production extension, not a hidden capability of this classroom stack.

All processes run on one Docker host for a classroom demonstration. Persistent volumes are not backups and cannot protect against host/disk loss. Existing MongoDB/YugabyteDB data stays in the original separate project and is not imported automatically.
