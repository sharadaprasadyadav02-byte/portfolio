// Kafka & databases deep-dive notes. Block format: see java.js.

const kafka = {
  id: "kafka-internals",
  title: "Kafka internals: ordering, durability and delivery guarantees",
  summary:
    "How partitions, replicas and consumer groups really work, which producer and consumer settings decide whether you lose or duplicate messages, and how I pick a partition key and partition count for high-volume telemetry.",
  tags: ["Kafka", "Streaming", "Reliability"],
  body: [
    ["h", "Kafka is a distributed, append-only log"],
    [
      "p",
      "A **topic** is split into **partitions**. Each partition is an ordered, append-only log stored on disk. Every message gets an increasing **offset** inside its partition. Consumers do not delete messages; they just remember which offset they have read up to. Messages stay until the retention time or size is reached, so you can replay history — that single property is why Kafka is used for event sourcing, backfills and recovery.",
    ],
    [
      "ul",
      [
        "**Ordering is guaranteed only inside one partition**, never across the whole topic.",
        "Kafka is fast because it writes sequentially, relies on the OS page cache, batches and compresses messages, and sends data to consumers with zero-copy (`sendfile`).",
      ],
    ],

    ["h", "Choosing the partition key"],
    [
      "p",
      "The producer hashes the message key (murmur2) to choose a partition, so **all messages with the same key go to the same partition, in order**. For vehicle telemetry the natural key is the device id: every GPS point of one vehicle is processed in order, while different vehicles are spread across partitions.",
    ],
    [
      "warn",
      [
        "**Hot keys**: one very chatty key makes one partition much busier than the rest. Check per-partition lag, not just total lag.",
        "**Changing the partition count changes the key → partition mapping.** Ordering per key is broken for messages around the change. Plan the count up front.",
        "A `null` key spreads messages across partitions (the sticky partitioner fills one batch at a time) — fine for throughput, useless for ordering.",
      ],
    ],

    ["h", "Replication: leaders, followers and the ISR"],
    [
      "p",
      "Each partition has one **leader** and several **followers** on other brokers (replication factor, usually 3). Producers and consumers talk to the leader. Followers fetch from the leader. Followers that are caught up form the **ISR** (in-sync replicas). If the leader dies, a new leader is elected from the ISR, so no acknowledged data is lost.",
    ],
    [
      "table",
      ["Setting", "Where", "What it means"],
      [
        ["`replication.factor=3`", "Topic", "Three copies of each partition"],
        ["`min.insync.replicas=2`", "Topic/broker", "A write with `acks=all` needs at least 2 replicas in sync, otherwise it is rejected"],
        ["`acks=all`", "Producer", "Leader waits for all ISR replicas before confirming"],
        ["`unclean.leader.election.enable=false`", "Broker", "Never elect an out-of-sync replica as leader (prefer unavailability over data loss)"],
      ],
    ],
    [
      "p",
      "The combination **RF=3, min.insync.replicas=2, acks=all** survives one broker failure with no data loss and no downtime. That is my default for anything that matters.",
    ],

    ["h", "The producer: batching, retries and idempotence"],
    [
      "p",
      "`send()` does not send immediately. Records go into a per-partition batch in memory; a background thread sends a batch when it is full (`batch.size`) or after `linger.ms`. A small linger (5–20 ms) with compression (`lz4` or `zstd`) massively increases throughput for telemetry.",
    ],
    [
      "p",
      "Retries used to cause **duplicates and reordering**: the broker writes a batch, the ack is lost, the producer retries, the batch is written twice. The **idempotent producer** (`enable.idempotence=true`, default since Kafka 3.0) fixes this: each producer has an id and each batch a sequence number, and the broker drops duplicates and keeps order (with up to 5 in-flight requests).",
    ],
    [
      "code",
      "Producer settings I use for important events",
      `
acks=all
enable.idempotence=true
retries=2147483647
delivery.timeout.ms=120000      # total time to try before failing the send
max.in.flight.requests.per.connection=5
linger.ms=10
compression.type=zstd`,
    ],
    [
      "tip",
      "Always check the result of `send()` (callback or future). A send that fails after `delivery.timeout.ms` is otherwise lost silently. Log it, count it in a metric, and alert on it.",
    ],

    ["h", "Consumer groups and rebalancing"],
    [
      "p",
      "Consumers with the same `group.id` share the work: **each partition is assigned to exactly one consumer in the group**. So the partition count is the upper limit of parallelism; a 12-partition topic can use at most 12 consumers in one group. Different groups each get a full copy of the stream.",
    ],
    [
      "p",
      "When a consumer joins, leaves, or is considered dead, the group **rebalances**. With the old eager protocol every consumer stops during a rebalance. Use the **cooperative sticky assignor** (incremental rebalancing) and, for stable pods, **static membership** (`group.instance.id`) so a quick restart does not trigger a rebalance.",
    ],
    [
      "warn",
      "If processing one `poll()` batch takes longer than `max.poll.interval.ms` (5 minutes by default), the consumer is kicked out and its partitions move — then the same records are processed again by someone else. Slow batches cause rebalance loops. Lower `max.poll.records` or move slow work out of the poll loop.",
    ],

    ["h", "Offsets and delivery guarantees"],
    [
      "table",
      ["Guarantee", "How it happens", "Risk"],
      [
        ["At-most-once", "Commit offset **before** processing", "Crash after commit = message lost"],
        ["At-least-once", "Process, **then** commit", "Crash before commit = message processed again"],
        ["Exactly-once (Kafka → Kafka)", "Transactions: consume, produce and commit offsets atomically", "Only inside Kafka; external side effects still need idempotence"],
      ],
    ],
    [
      "p",
      "Most real systems use **at-least-once + idempotent processing**. I turn off auto-commit (`enable.auto.commit=false`) and commit after the batch is safely written (e.g. bulk upsert into MongoDB keyed by device id + timestamp). A replayed message then just rewrites the same document.",
    ],
    [
      "code",
      "Spring Kafka: manual ack after a successful batch",
      `
@KafkaListener(topics = "telemetry.raw", groupId = "position-writer", batch = "true")
public void onBatch(List<ConsumerRecord<String, byte[]>> records, Acknowledgment ack) {
  List<Position> positions = records.stream().map(decoder::decode).toList();
  positionRepository.bulkUpsert(positions);   // idempotent: key = deviceId + gpsTime
  ack.acknowledge();                          // commit only after the write succeeded
}`,
    ],

    ["h", "Retries and dead-letter topics"],
    [
      "p",
      "A single bad message (a corrupt packet, an unknown protocol version) must not block a partition forever. Use a bounded retry with backoff for **transient** errors (DB down), and send **permanent** errors (cannot parse) to a **dead-letter topic** with the original payload and error headers. Spring Kafka’s `DefaultErrorHandler` + `DeadLetterPublishingRecoverer` does this, and non-blocking retry topics (`@RetryableTopic`) keep the main partition moving.",
    ],

    ["h", "How many partitions?"],
    [
      "ul",
      [
        "Start from target throughput: partitions ≥ max(target ÷ producer throughput per partition, target ÷ consumer throughput per partition).",
        "Leave room to scale consumers later, because adding partitions changes key mapping.",
        "Not too many: each partition costs file handles, memory and leader-election time. Tens to low hundreds per topic is normal for most systems.",
      ],
    ],

    ["h", "What I monitor"],
    [
      "ul",
      [
        "**Consumer lag per partition** (records and time). Growing lag = consumers too slow or stuck.",
        "Under-replicated partitions and offline partitions on brokers.",
        "Producer error rate and record send latency.",
        "Rebalance rate. Frequent rebalances usually mean slow processing or unstable pods.",
      ],
    ],
    [
      "interview",
      [
        "**Q: How do you keep ordering for one customer but scale overall?** Use the customer id as the key: same key, same partition, ordered. Different keys spread across partitions.",
        "**Q: Can Kafka lose data with acks=all?** Yes if `min.insync.replicas=1`: the ISR can shrink to just the leader, it acks, then dies. Use min ISR 2 with RF 3.",
        "**Q: More consumers than partitions?** The extra consumers stay idle. Parallelism per group is capped by partition count.",
      ],
    ],
  ],
};

const mongo = {
  id: "mongodb-modeling-indexing",
  title: "MongoDB at scale: data modelling, indexes and sharding",
  summary:
    "How I design documents for read patterns, the ESR rule for compound indexes, reading `explain()` output, write and read concerns, and choosing a shard key for millions of GPS points per day.",
  tags: ["MongoDB", "Indexing", "Data modelling"],
  body: [
    ["h", "Model for how the data is read"],
    [
      "p",
      "In SQL you normalise first and join later. In MongoDB you design documents around the **queries** the application runs, because data that is read together should live together. The main decision is **embed vs reference**:",
    ],
    [
      "table",
      ["Embed when…", "Reference when…"],
      [
        ["Child data is always read with the parent", "Child data is read on its own"],
        ["Number of children is small and bounded", "Children grow without limit (events, GPS points)"],
        ["Children are not shared", "Many parents share the same child"],
      ],
    ],
    [
      "warn",
      "Never put an **unbounded array** in a document (for example every GPS point of a vehicle inside the vehicle document). Documents have a 16 MB limit, and big arrays make every update rewrite a large document. Use one document per event, or the **bucket pattern**.",
    ],

    ["h", "Patterns I use for telemetry"],
    [
      "ul",
      [
        "**Bucket pattern**: one document per device per hour holding an array of points (bounded). Fewer documents, smaller indexes, fast range reads.",
        "**Time-series collections** (MongoDB 5.0+): declare `timeField` and `metaField` (device id) and MongoDB stores data in compressed buckets automatically. Good default for raw sensor data.",
        "**Computed/summary pattern**: pre-compute daily distance, idle time and fuel per vehicle into a summary collection, instead of aggregating raw points on every report request.",
        "**TTL index** to expire raw data after N days, once it is archived (for example to Parquet on S3).",
      ],
    ],

    ["h", "How a compound index really works"],
    [
      "p",
      "A compound index is a B-tree sorted by the first field, then by the second inside equal first values, and so on — like a phone book sorted by last name, then first name. That is why **field order matters** and why an index on `{ deviceId: 1, ts: -1 }` can answer ‘latest points of one device’ but not ‘all points in the last hour across devices’ efficiently.",
    ],
    ["h3", "The ESR rule: Equality, Sort, Range"],
    [
      "p",
      "Order the fields in a compound index as: fields tested for **equality** first, then fields used to **sort**, then fields used in a **range** filter. Example query: trips of one vehicle with status ‘completed’, in a date range, newest first.",
    ],
    [
      "code",
      "Applying ESR",
      `
// query
db.trips.find({ vehicleId: "V123", status: "COMPLETED", start: { $gte: from, $lt: to } })
        .sort({ start: -1 })

// index: equality fields, then the sort/range field
db.trips.createIndex({ vehicleId: 1, status: 1, start: -1 })`,
    ],
    [
      "p",
      "Here the sort field and the range field are the same, which is the best case. If the range is on a *different* field than the sort, putting the range before the sort forces an in-memory sort (`SORT` stage), which is slow and limited in memory.",
    ],

    ["h", "Reading explain() like a detective"],
    [
      "code",
      "What to look at",
      `
db.trips.find({...}).sort({...}).explain("executionStats")

winningPlan.stage      IXSCAN good | COLLSCAN bad on big collections | SORT = in-memory sort
nReturned              documents returned
totalKeysExamined      index entries read
totalDocsExamined      documents loaded from disk/cache
executionTimeMillis`,
    ],
    [
      "p",
      "The goal is **keys examined ≈ docs examined ≈ returned**. If docs examined is 100,000 and returned is 50, the index is not selective for that query. A **covered query** (all filtered and returned fields are in the index, `_id` excluded) has docs examined = 0.",
    ],
    [
      "tip",
      [
        "Every index speeds reads but slows writes and uses RAM. For write-heavy telemetry I keep indexes few and targeted.",
        "Indexes should fit in RAM (the WiredTiger cache). If the working set does not fit, latency jumps.",
        "Use `$indexStats` to find indexes nobody uses and drop them.",
      ],
    ],

    ["h", "Aggregation pipelines that stay fast"],
    [
      "ul",
      [
        "Put `$match` (and `$sort` + `$limit`) **first** so they can use indexes and cut data early.",
        "`$project` away fields you do not need before heavy stages like `$group` or `$lookup`.",
        "`$lookup` is a join; on large collections it is expensive. Prefer embedding or pre-computed summaries for hot reports.",
        "Stages have a 100 MB memory limit; large `$group`/`$sort` need `allowDiskUse` — usually a sign the query should be redesigned.",
      ],
    ],

    ["h", "Write concern, read concern and replica sets"],
    [
      "table",
      ["Setting", "Meaning", "Use"],
      [
        ["`w: 1`", "Primary acknowledged", "High-volume, losable data (raw pings)"],
        ["`w: majority`", "Majority of nodes have it; survives failover", "Business data (trips, alerts, bills)"],
        ["`j: true`", "Written to the on-disk journal", "Combine with majority for durability"],
        ["`readConcern: majority`", "Read only data that cannot be rolled back", "Reads that must not see rolled-back writes"],
        ["`readPreference: secondary`", "Read from replicas", "Reports/analytics; data may be slightly stale"],
      ],
    ],
    [
      "p",
      "MongoDB supports multi-document ACID transactions on replica sets, but they cost more and should be short. If you need them often, the document model is probably wrong.",
    ],

    ["h", "Sharding and the shard key"],
    [
      "p",
      "Sharding splits a collection across machines by a **shard key**. A good key has high cardinality, spreads writes evenly, and lets common queries target one shard.",
    ],
    [
      "table",
      ["Shard key", "Problem / benefit"],
      [
        ["`{ ts: 1 }` (time only)", "Bad: all new writes go to the last chunk — one hot shard"],
        ["`{ deviceId: 'hashed' }`", "Even writes, but range queries by time hit all shards"],
        ["`{ deviceId: 1, ts: 1 }`", "Good for telemetry: writes spread by device, queries for one device and time range hit one shard"],
      ],
    ],
    [
      "interview",
      [
        "**Q: Query is slow even with an index. Why?** Check `explain`: wrong field order (ESR), an in-memory `SORT`, low selectivity, or the index not fitting in RAM.",
        "**Q: Embed or reference order items?** Embed if items are bounded and always read with the order. Reference if they grow without limit or are read alone.",
        "**Q: Why not shard on timestamp?** Monotonic keys send every insert to one shard, so you get one hot shard and no write scaling.",
      ],
    ],
  ],
};

const postgres = {
  id: "postgresql-mvcc-indexes",
  title: "PostgreSQL internals every backend developer should know",
  summary:
    "MVCC and why VACUUM exists, isolation levels and the anomalies each one allows, the right index type for each job, reading `EXPLAIN ANALYZE`, and the locking mistakes that freeze production.",
  tags: ["PostgreSQL", "SQL", "Transactions"],
  body: [
    ["h", "MVCC: readers never block writers"],
    [
      "p",
      "PostgreSQL never updates a row in place. An `UPDATE` writes a **new version** of the row (a new tuple) and marks the old one as expired. Each tuple has `xmin` (the transaction that created it) and `xmax` (the one that deleted or replaced it). Each transaction reads with a **snapshot** and only sees versions that were committed when its snapshot was taken. Result: a long report can read while other transactions write, and neither waits.",
    ],
    [
      "p",
      "The cost: old versions (**dead tuples**) pile up. **VACUUM** removes them and makes the space reusable; **autovacuum** does it in the background. VACUUM also ‘freezes’ old transaction ids to prevent transaction-id wraparound.",
    ],
    [
      "warn",
      [
        "A transaction left open for hours (an idle session in `idle in transaction`) stops VACUUM from cleaning any version newer than it. Tables and indexes bloat and queries slow down. Set `idle_in_transaction_session_timeout`.",
        "Very hot update tables may need per-table autovacuum tuning (lower `autovacuum_vacuum_scale_factor`).",
      ],
    ],

    ["h", "Isolation levels and anomalies"],
    [
      "table",
      ["Level", "Dirty read", "Non-repeatable read", "Phantom", "Write skew"],
      [
        ["Read Committed (default)", "No", "Possible", "Possible", "Possible"],
        ["Repeatable Read (snapshot)", "No", "No", "No (in PostgreSQL)", "Possible"],
        ["Serializable (SSI)", "No", "No", "No", "No"],
      ],
    ],
    [
      "p",
      "In **Read Committed**, each *statement* gets a fresh snapshot, so two reads in one transaction can see different data. A classic bug is the **lost update**: two transactions read a balance of 100, both add 10, both write 110.",
    ],
    [
      "code",
      "Three correct ways to avoid a lost update",
      `
-- 1. Let the database do the math (atomic)
UPDATE wallet SET balance = balance + 10 WHERE id = 42;

-- 2. Pessimistic: lock the row while you decide
BEGIN;
SELECT balance FROM wallet WHERE id = 42 FOR UPDATE;
UPDATE wallet SET balance = 110 WHERE id = 42;
COMMIT;

-- 3. Optimistic: version column (JPA @Version does this)
UPDATE wallet SET balance = 110, version = version + 1
WHERE id = 42 AND version = 7;   -- 0 rows updated = someone else won, retry`,
    ],
    [
      "p",
      "**Write skew** is subtler: two doctors both check ‘at least one other doctor is on call’, both see yes, both go off call. Each transaction changed a different row, so row locks do not help. Only **Serializable** (or an explicit lock on the rule) prevents it. With Serializable, be ready to **retry** transactions that fail with a serialization error.",
    ],

    ["h", "Choosing the index type"],
    [
      "table",
      ["Index", "Good for", "Example"],
      [
        ["B-tree (default)", "Equality, ranges, sorting, prefix `LIKE 'abc%'`", "`WHERE vehicle_id = ? AND ts > ?`"],
        ["Hash", "Equality only", "Rarely better than B-tree"],
        ["GIN", "Values *inside* a column: JSONB, arrays, full text", "`WHERE payload @> '{\"type\":\"alarm\"}'`"],
        ["GiST / SP-GiST", "Geometric, ranges, nearest neighbour", "PostGIS: vehicles within 5 km"],
        ["BRIN", "Huge tables where values follow physical order", "Append-only telemetry by time: tiny index, fast ranges"],
      ],
    ],
    [
      "ul",
      [
        "**Composite index order** follows the same logic as MongoDB: equality columns first, then range/sort.",
        "**Partial index**: `CREATE INDEX ... WHERE status = 'ACTIVE'` — small and fast when queries always use that filter.",
        "**Covering index**: `INCLUDE (col)` enables an **index-only scan** without visiting the table.",
        "**Expression index**: `ON lower(email)` for case-insensitive lookups.",
        "Create indexes on live tables with `CREATE INDEX CONCURRENTLY` so writes are not blocked.",
      ],
    ],

    ["h", "Reading EXPLAIN ANALYZE"],
    [
      "code",
      "A query plan, annotated",
      `
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM trips WHERE vehicle_id = 42 AND started_at >= now() - interval '7 days';

Index Scan using trips_vehicle_started_idx on trips
   (cost=0.43..812.11 rows=210 width=96)
   (actual time=0.031..1.904 rows=198 loops=1)
   Index Cond: ((vehicle_id = 42) AND (started_at >= ...))
   Buffers: shared hit=205
Planning Time: 0.2 ms
Execution Time: 2.1 ms`,
    ],
    [
      "ul",
      [
        "Compare **estimated rows vs actual rows**. A big difference means stale statistics (`ANALYZE` the table) or correlated columns, and the planner may pick a bad plan.",
        "`Seq Scan` on a big table with a selective filter usually means a missing or unusable index (function on the column, type mismatch, leading wildcard).",
        "`Nested Loop` with a large outer side, or a `Sort` that spills to disk (`external merge`), are classic hot spots.",
        "`Buffers: shared read` = from disk; `hit` = from cache.",
      ],
    ],

    ["h", "Locks that freeze production"],
    [
      "ul",
      [
        "`ALTER TABLE ... ADD COLUMN ... DEFAULT` is cheap since PostgreSQL 11, but many other `ALTER TABLE` forms take an `ACCESS EXCLUSIVE` lock. Behind it, **every** new query on the table queues. Always set `lock_timeout` in migrations.",
        "Deadlocks: two transactions update the same rows in different order. Update rows in a consistent order (e.g. by primary key).",
        "Find blockers with `pg_stat_activity` and `pg_blocking_pids(pid)`.",
      ],
    ],

    ["h", "Connections are expensive"],
    [
      "p",
      "Each PostgreSQL connection is a separate OS process with its own memory. Hundreds of app pods each opening 20 connections can exhaust the server. Keep app pools small and, at scale, put **PgBouncer** in transaction-pooling mode in front of the database.",
    ],
    [
      "interview",
      [
        "**Q: Why does PostgreSQL need VACUUM?** MVCC keeps old row versions; VACUUM removes dead versions and prevents transaction-id wraparound.",
        "**Q: Optimistic vs pessimistic locking?** Optimistic (version column) when conflicts are rare — no locks, retry on conflict. Pessimistic (`SELECT ... FOR UPDATE`) when conflicts are frequent or the retry is expensive.",
        "**Q: Index exists but not used?** Low selectivity, stale stats, a function or cast on the column, or the leading column of a composite index is missing from the filter.",
      ],
    ],
  ],
};

const redis = {
  id: "redis-caching-patterns",
  title: "Redis and caching: patterns, failure modes and distributed locks",
  summary:
    "Why Redis is fast, which data structure fits which job, cache-aside vs write-through, how to stop cache stampedes and penetration, eviction policies, and the honest truth about Redis-based locks.",
  tags: ["Redis", "Caching", "Performance"],
  body: [
    ["h", "Why Redis is fast"],
    [
      "p",
      "Redis keeps all data in memory, executes commands on a **single main thread** (so no locks inside), uses an event loop with non-blocking IO (IO threads can help with network reads/writes in newer versions), and has compact data structures. A single command is atomic because nothing else runs at the same time. The flip side: **one slow command (like `KEYS *` on millions of keys) blocks everyone**. Use `SCAN` instead.",
    ],

    ["h", "Pick the right data structure"],
    [
      "table",
      ["Structure", "Typical use"],
      [
        ["String", "Cache a JSON value, counters (`INCR`), flags with expiry"],
        ["Hash", "Object with fields, e.g. live vehicle state: lat, lng, speed, ignition"],
        ["List", "Simple queues, last-N items (`LPUSH` + `LTRIM`)"],
        ["Set", "Unique members: online device ids"],
        ["Sorted set", "Leaderboards, time-ordered items, rate-limit windows, delayed jobs"],
        ["Geo (sorted set)", "`GEOSEARCH`: vehicles within 2 km of a point"],
        ["Stream", "Append-only log with consumer groups (light Kafka-like use)"],
        ["HyperLogLog", "Approximate unique counts with tiny memory"],
      ],
    ],

    ["h", "Caching patterns"],
    [
      "table",
      ["Pattern", "How", "Trade-off"],
      [
        ["Cache-aside (lazy loading)", "Read cache; on miss read DB and fill cache. On write, update DB then **delete** the key", "Simple, most common; first read is slow"],
        ["Read-through", "The cache library loads from DB itself", "Cleaner code; library dependent"],
        ["Write-through", "Write cache and DB together", "Cache always fresh; slower writes"],
        ["Write-behind", "Write cache now, DB later in batches", "Fast writes; risk of loss"],
      ],
    ],
    [
      "tip",
      "On update, **delete** the cache key instead of writing the new value. Two concurrent writers can otherwise leave an old value in the cache forever. Deleting means the next reader loads the fresh value. Always set a TTL as a safety net.",
    ],

    ["h", "Three classic cache failures"],
    ["h3", "Cache stampede (thundering herd)"],
    [
      "p",
      "A hot key expires and 5,000 requests miss at the same moment, all hitting the database. Fixes:",
    ],
    [
      "ul",
      [
        "Let only one request rebuild: a short lock (`SET key:lock 1 NX PX 5000`) — others wait briefly or serve the stale value.",
        "**Add jitter to TTLs** so many keys do not expire together.",
        "Refresh hot keys early in the background (before expiry).",
      ],
    ],
    ["h3", "Cache penetration"],
    [
      "p",
      "Requests for keys that do not exist anywhere (often bots trying random ids) always miss the cache and always hit the DB. Fix: cache the ‘not found’ result for a short time, or put a **Bloom filter** in front.",
    ],
    ["h3", "Cache avalanche"],
    [
      "p",
      "Redis itself goes down, or many keys expire together, and the full load lands on the DB. Fixes: TTL jitter, replicas with automatic failover, a small local in-memory cache (Caffeine) as a first level, and circuit breakers/rate limits in front of the DB.",
    ],

    ["h", "Memory and eviction"],
    [
      "p",
      "Set `maxmemory` and choose a policy. For a pure cache, `allkeys-lfu` (keep frequently used keys) or `allkeys-lru` is right. For a Redis that also holds data which must not disappear, `volatile-*` policies evict only keys with a TTL. The default `noeviction` returns errors on writes when memory is full — good for a datastore, bad for a cache.",
    ],

    ["h", "Persistence and availability"],
    [
      "ul",
      [
        "**RDB** snapshots: compact, fast restarts, but you can lose the last minutes.",
        "**AOF** (append-only file): logs every write; with `appendfsync everysec` you lose at most about a second.",
        "**Replication + Sentinel** for automatic failover; **Redis Cluster** to shard data across nodes (16,384 hash slots). In cluster mode, multi-key commands need keys in the same slot — use hash tags like `{vehicle:42}:state`.",
        "Replication is asynchronous: a write acknowledged by the primary can be lost if it fails before replicating.",
      ],
    ],

    ["h", "Distributed locks: use with care"],
    [
      "code",
      "The basic correct lock",
      `
SET lock:report:42 <unique-token> NX PX 30000    # acquire only if free, auto-expire

-- release only if we still own it (Lua script runs atomically)
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end`,
    ],
    [
      "ul",
      [
        "The expiry prevents a crashed holder from locking forever. The unique token prevents deleting someone else’s lock.",
        "But a long GC pause or slow network can make the lock **expire while the holder still thinks it owns it**. Two workers then run at once.",
        "For **efficiency** (avoid doing the same job twice) a Redis lock is fine. For **correctness** (money, inventory), protect the resource itself with a **fencing token** or a DB constraint/version check.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Update DB then cache, or cache then DB?** Update the DB, then delete the cache key. Updating the cache directly can leave stale data under concurrency.",
        "**Q: How do you prevent a stampede on a hot key?** One rebuilder via a short lock or request coalescing, TTL jitter, and serving stale data while refreshing.",
        "**Q: Is Redis single-threaded?** Command execution is single-threaded, which makes each command atomic. Newer versions use extra threads for network IO and background tasks.",
      ],
    ],
  ],
};

export default [kafka, mongo, postgres, redis];
