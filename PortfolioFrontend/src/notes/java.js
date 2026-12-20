// Java & Spring Boot deep-dive notes.
// Block format: ["h", title] ["p", text] ["ul"|"ol", items] ["code", label, text]
// ["table", head, rows] ["flow", steps] ["interview"|"tip"|"warn", text or items]

const jvmGc = {
  id: "jvm-memory-gc",
  title: "JVM memory and garbage collection, explained from the inside",
  summary:
    "Where objects live, how G1 and ZGC clean them up, why a service with free heap can still die with OutOfMemoryError, and the exact steps I follow when memory goes wrong in production.",
  tags: ["JVM", "GC", "Performance"],
  body: [
    ["h", "The memory map of a running JVM"],
    [
      "p",
      "When people say ‘JVM memory’ they usually mean the heap. But a Java process uses much more than the heap, and most container OOM kills I have seen came from the part people forget. A running JVM has these areas:",
    ],
    [
      "table",
      ["Area", "What lives there", "Controlled by"],
      [
        ["Heap", "All objects and arrays created with `new`", "`-Xms`, `-Xmx`, `-XX:MaxRAMPercentage`"],
        ["Metaspace", "Class metadata: methods, fields, bytecode", "`-XX:MaxMetaspaceSize` (unbounded by default)"],
        ["Thread stacks", "One stack per platform thread: frames, local variables", "`-Xss` (often 1 MB per thread)"],
        ["Code cache", "Machine code produced by the JIT compiler", "`-XX:ReservedCodeCacheSize`"],
        ["Direct memory", "Off-heap `ByteBuffer`s used by NIO, Netty, Kafka clients", "`-XX:MaxDirectMemorySize`"],
        ["GC and JVM internals", "Card tables, remembered sets, symbol tables", "Mostly automatic"],
      ],
    ],
    [
      "p",
      "So the real memory of a Java process is roughly: **heap + metaspace + (threads × stack size) + code cache + direct memory + GC overhead**. If you give a container 2 GB and set `-Xmx2g`, the process will cross the limit and the kernel will kill it with exit code 137, without any Java stack trace.",
    ],
    [
      "tip",
      "In containers I set `-XX:MaxRAMPercentage=70` (or 60–75 depending on how much off-heap the app uses) instead of a hard `-Xmx`. For a Netty-heavy service that uses a lot of direct buffers I go lower, around 50–60%, and set `-XX:MaxDirectMemorySize` explicitly.",
    ],

    ["h", "Generational idea: most objects die young"],
    [
      "p",
      "Almost every collector in HotSpot is built on one observation: most objects become garbage very soon after they are created (request DTOs, temporary strings, iterators). So the heap is split into a **young generation** and an **old generation**.",
    ],
    [
      "flow",
      ["New object → Eden", "Survives a minor GC → Survivor space", "Survives N times (tenuring) → Old gen", "Old gen full → mixed / full collection"],
    ],
    [
      "ul",
      [
        "**Minor (young) GC** copies only the live objects out of Eden. Cost depends on how many objects are *alive*, not how many were created. That is why creating lots of short-lived objects is cheap.",
        "**Promotion** happens when an object survives enough young collections (the tenuring threshold) or when survivor space overflows. Premature promotion fills old gen with objects that would have died soon, and that is a classic cause of long pauses.",
        "**Old gen collection** is where pauses can become large, because old gen is big and full of long-lived, connected objects.",
      ],
    ],

    ["h", "How GC finds garbage: reachability, not reference counting"],
    [
      "p",
      "The JVM does not count references. It starts from **GC roots** (local variables on thread stacks, static fields, JNI references, active monitors) and marks everything reachable. Whatever is not marked is garbage. This is why circular references are not a problem in Java: two objects pointing to each other but unreachable from any root are both collected.",
    ],
    [
      "p",
      "It also explains the most common ‘memory leak’ in Java: an object is still reachable when you no longer need it. Typical cases I have debugged:",
    ],
    [
      "ul",
      [
        "A static `Map` used as a cache with no size limit or expiry.",
        "Listeners or callbacks registered but never removed.",
        "`ThreadLocal` values in thread pools. The pool thread never dies, so the value is never cleared unless you call `remove()` in a `finally` block.",
        "Per-connection state kept in a map keyed by channel id, but the entry is not removed when the TCP connection closes.",
      ],
    ],

    ["h", "G1: the default collector and how it really works"],
    [
      "p",
      "G1 (Garbage First) is the default since Java 9. Instead of two big contiguous areas, it divides the heap into many equal **regions** (1–32 MB). Each region is Eden, Survivor, Old or Humongous at any moment.",
    ],
    [
      "ol",
      [
        "**Young collections** evacuate live objects from Eden and Survivor regions into new regions. They are stop-the-world but short.",
        "When old gen occupancy crosses the IHOP threshold (Initiating Heap Occupancy Percent), G1 starts a **concurrent marking** cycle that runs alongside the application.",
        "After marking, G1 knows how much garbage each old region holds. **Mixed collections** then clean young regions plus the old regions with the most garbage first. That is the meaning of the name.",
        "A **Full GC** happens only if G1 cannot keep up (evacuation failure, or allocation faster than marking). A full GC in G1 logs is a red flag, not normal behaviour.",
      ],
    ],
    [
      "p",
      "G1’s main knob is a pause-time goal, `-XX:MaxGCPauseMillis` (default 200 ms). G1 adapts the young generation size to try to meet it. Setting it too low makes young gen tiny and GC very frequent, which lowers throughput.",
    ],
    [
      "warn",
      "**Humongous objects**: any object larger than half a region is allocated directly in old-gen humongous regions. Large `byte[]` buffers (for example video frames or big JSON payloads) can fragment the heap and trigger early collections. Fix it by reusing buffers, streaming instead of building one huge array, or increasing `-XX:G1HeapRegionSize`.",
    ],

    ["h", "ZGC and Shenandoah: when pauses must be tiny"],
    [
      "p",
      "ZGC does almost all its work concurrently, including moving objects. It uses **coloured pointers** and **load barriers**: when the application reads a reference, a small check makes sure it points to the object’s current location. Pause times stay under a millisecond and do not grow with heap size. Since Java 21, **Generational ZGC** (`-XX:+UseZGC -XX:+ZGenerational`, the default mode from Java 23) brings the young/old idea to ZGC and improves throughput.",
    ],
    [
      "table",
      ["Collector", "Best for", "Trade-off"],
      [
        ["Parallel", "Batch jobs, max throughput", "Long stop-the-world pauses"],
        ["G1", "Most services, balanced latency and throughput", "Pauses of tens to hundreds of ms under pressure"],
        ["ZGC", "Low-latency APIs, large heaps, real-time streaming", "Some CPU and memory overhead for barriers"],
        ["Serial", "Tiny containers with one CPU", "Single-threaded collection"],
      ],
    ],
    [
      "p",
      "For a real-time telematics server that must keep thousands of TCP connections smooth, a 300 ms pause means delayed GPS packets and device heartbeats piling up. That is the kind of workload where trying ZGC is worth it.",
    ],

    ["h", "Not every OutOfMemoryError is the same"],
    [
      "table",
      ["Message", "Real cause", "First thing to check"],
      [
        ["`Java heap space`", "Heap full of live objects", "Heap dump: who holds the memory?"],
        ["`GC overhead limit exceeded`", "Over 98% time in GC, under 2% heap recovered", "Same as above; app is close to heap limit"],
        ["`Metaspace`", "Too many classes loaded", "Class-loader leaks, dynamic proxies, hot redeploys"],
        ["`unable to create native thread`", "OS thread limit or no memory for stacks", "Thread count; unbounded thread creation"],
        ["`Direct buffer memory`", "Off-heap buffers not released", "Netty `ByteBuf` leaks, NIO buffers"],
        ["Container exit 137, no Java error", "Kernel OOM killer: total process memory over the limit", "RSS vs container limit, heap percentage too high"],
      ],
    ],

    ["h", "My step-by-step when memory goes wrong"],
    [
      "ol",
      [
        "**Turn on GC logs before you need them**: `-Xlog:gc*:file=/logs/gc.log:time,uptime:filecount=5,filesize=20m`. They cost almost nothing.",
        "**Always capture a dump on OOM**: `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps`. In Kubernetes, write it to a mounted volume or it dies with the pod.",
        "**Watch the trend, not one number.** Look at heap used *after* GC. If the floor keeps rising over hours, it is a leak. If it is flat but high, the heap is just too small.",
        "**Live inspection**: `jcmd <pid> GC.heap_info`, `jcmd <pid> GC.class_histogram` (top object types), `jstat -gcutil <pid> 1000` (GC every second).",
        "**Analyse the dump** in Eclipse MAT: open the *Dominator Tree* and *Leak Suspects*. Look at **retained size**, not shallow size; one `HashMap` may retain 2 GB.",
        "**Native memory**: if RSS is much bigger than the heap, start with `-XX:NativeMemoryTracking=summary` and `jcmd <pid> VM.native_memory summary`.",
      ],
    ],
    [
      "code",
      "Useful JVM flags for a containerised service",
      `
-XX:+UseG1GC
-XX:MaxRAMPercentage=70
-XX:+HeapDumpOnOutOfMemoryError
-XX:HeapDumpPath=/dumps
-Xlog:gc*:file=/logs/gc.log:time,uptime:filecount=5,filesize=20m
-XX:+ExitOnOutOfMemoryError   # let Kubernetes restart a broken JVM`,
    ],

    ["h", "Writing code the GC likes"],
    [
      "ul",
      [
        "Short-lived objects are cheap. Do not pool ordinary objects ‘for performance’; pooling makes them long-lived and moves the cost to old gen.",
        "Do pool or reuse **big** buffers and expensive objects (byte arrays for frames, `ObjectMapper`, DB connections).",
        "Bound every cache: size limit and expiry (Caffeine does both).",
        "Stream large data (cursors, `Stream` from JDBC/Mongo, chunked reads) instead of loading everything into a `List`.",
        "Prefer primitive arrays over boxed collections in hot paths; `List<Long>` of 10 million items is about 4–5 times larger than `long[]`.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Heap usage is 90% but the app is fine. Is that a problem?** Not by itself. Heap usage before GC is always high. The useful signal is heap after GC and GC pause time.",
        "**Q: Can Java have memory leaks with a GC?** Yes. The GC only frees unreachable objects; a leak is an object that is reachable but no longer useful, like an unbounded static map.",
        "**Q: Pod restarts with exit code 137 but no OOM in logs?** The kernel killed it. Total process memory (heap + off-heap) crossed the container limit. Lower `MaxRAMPercentage` or raise the limit, and check direct memory and threads.",
      ],
    ],
  ],
};

const concurrency = {
  id: "java-concurrency",
  title: "Java concurrency: from the memory model to virtual threads",
  summary:
    "Why `volatile` is not enough for a counter, how `ConcurrentHashMap` avoids a global lock, how I size thread pools, and what Java 21 virtual threads really change for a backend developer.",
  tags: ["Concurrency", "Java 21", "Threads"],
  body: [
    ["h", "Three problems every concurrent program must solve"],
    [
      "ul",
      [
        "**Atomicity**: an operation like `count++` is three steps (read, add, write). Two threads can interleave and lose an update.",
        "**Visibility**: a value written by one thread may sit in a CPU cache or register and not be seen by another thread.",
        "**Ordering**: the compiler and CPU may reorder instructions as long as the single-threaded result is the same. Another thread can observe the reordered effect.",
      ],
    ],
    [
      "p",
      "Every tool in `java.util.concurrent` exists to solve one or more of these three. If you can say which of the three a tool fixes, you understand it.",
    ],

    ["h", "The Java Memory Model in one idea: happens-before"],
    [
      "p",
      "The JMM does not promise that threads see each other’s writes immediately. It only promises that if action A **happens-before** action B, then B sees the effects of A. The main happens-before rules:",
    ],
    [
      "ul",
      [
        "Unlocking a monitor happens-before every later lock of the **same** monitor.",
        "A write to a `volatile` field happens-before every later read of that field.",
        "`Thread.start()` happens-before anything the started thread does; everything a thread does happens-before another thread returns from `join()` on it.",
        "Completing a task submitted to an executor happens-before `Future.get()` returns.",
        "Happens-before is transitive: if A → B and B → C, then A → C.",
      ],
    ],
    [
      "code",
      "Safe publication with volatile",
      `
class ConfigHolder {
  private volatile Config current;        // volatile gives visibility + ordering

  void reload() {
    Config fresh = loadFromDb();          // build the object fully first
    current = fresh;                      // then publish with one volatile write
  }

  Config get() { return current; }       // readers always see a complete object
}`,
    ],
    [
      "warn",
      "`volatile` fixes visibility and ordering, **not** atomicity. `volatile int count; count++;` is still a race. Use `AtomicInteger`/`LongAdder` or a lock for read-modify-write.",
    ],

    ["h", "synchronized, ReentrantLock and CAS"],
    [
      "table",
      ["Tool", "How it works", "When I use it"],
      [
        ["`synchronized`", "Intrinsic monitor on an object; automatic release, even on exceptions", "Simple critical sections"],
        ["`ReentrantLock`", "Explicit lock with `tryLock`, timeouts, fairness, multiple conditions", "Need timeouts or interruptible waits"],
        ["`ReadWriteLock` / `StampedLock`", "Many readers or one writer; StampedLock adds optimistic reads", "Read-heavy shared data"],
        ["`AtomicLong` (CAS)", "Lock-free compare-and-swap loop in hardware", "Single variable counters and flags"],
        ["`LongAdder`", "Spreads updates over cells, sums on read", "Very hot counters (metrics)"],
      ],
    ],
    [
      "p",
      "**Compare-and-swap** says: ‘set the value to X only if it is still Y’. If another thread changed it, retry. It avoids blocking, but under heavy contention many threads retry and burn CPU. That is exactly the problem `LongAdder` solves for counters: each thread mostly updates its own cell.",
    ],

    ["h", "ConcurrentHashMap: why it scales"],
    [
      "p",
      "In Java 8+, `ConcurrentHashMap` has no global lock. Reads are lock-free (the table and node values are read with volatile semantics). For writes it uses **CAS to insert into an empty bin**, and only if the bin already has nodes does it `synchronized` on the **first node of that bin**. So two threads writing to different bins never block each other. When a bin gets long (8+ nodes and table size at least 64), it turns into a red-black tree, so a bad hash cannot make lookups O(n).",
    ],
    [
      "warn",
      [
        "Each single method is atomic, but a **sequence** is not. `if (!map.containsKey(k)) map.put(k, v);` is a race. Use `putIfAbsent`, `computeIfAbsent`, or `merge`.",
        "Do not do slow work (network calls) inside `computeIfAbsent`: the bin stays locked and other writers to that bin wait.",
      ],
    ],
    [
      "code",
      "Correct atomic update patterns",
      `
// count events per device, safely, without an explicit lock
ConcurrentHashMap<String, LongAdder> counts = new ConcurrentHashMap<>();
counts.computeIfAbsent(deviceId, id -> new LongAdder()).increment();

// keep the latest position only if it is newer
latest.merge(deviceId, newPos, (oldP, newP) -> newP.time() > oldP.time() ? newP : oldP);`,
    ],

    ["h", "Thread pools: sizing and the dangers of the defaults"],
    [
      "p",
      "A thread pool is a queue plus a set of workers. `ThreadPoolExecutor` creates threads in this order: up to `corePoolSize`, then it **queues** tasks, and only when the queue is full does it grow to `maximumPoolSize`. Many people expect the opposite.",
    ],
    [
      "ul",
      [
        "`Executors.newFixedThreadPool(n)` uses an **unbounded** `LinkedBlockingQueue`. Under overload the queue grows until the heap is full.",
        "`Executors.newCachedThreadPool()` has no thread limit. A traffic spike can create thousands of threads.",
        "In production I build `ThreadPoolExecutor` directly with a **bounded queue**, a named `ThreadFactory`, and an explicit rejection policy (`CallerRunsPolicy` gives natural backpressure).",
      ],
    ],
    [
      "p",
      "**Sizing rule of thumb** (from *Java Concurrency in Practice*): threads ≈ CPU cores × (1 + wait time / compute time). CPU-bound work: about the number of cores. IO-bound work (DB calls, HTTP calls): many more, because threads mostly wait. Then measure: if CPU is low and latency is high, threads are waiting on something else (DB pool, downstream service).",
    ],
    [
      "code",
      "A production-style executor",
      `
ThreadPoolExecutor pool = new ThreadPoolExecutor(
    16, 32,                                   // core, max
    60, TimeUnit.SECONDS,                     // idle time for extra threads
    new ArrayBlockingQueue<>(1_000),          // bounded: overload is visible
    Thread.ofPlatform().name("report-", 0).factory(),
    new ThreadPoolExecutor.CallerRunsPolicy() // slow the producer down instead of dropping
);`,
    ],

    ["h", "CompletableFuture without surprises"],
    [
      "ul",
      [
        "Without an executor argument, `supplyAsync` runs on `ForkJoinPool.commonPool()`, which is sized for CPU work. Blocking IO there can starve the whole JVM’s parallel streams. **Always pass your own executor for IO.**",
        "`thenApply` transforms a value; `thenCompose` chains another async call (like `flatMap`); `thenCombine` joins two independent futures; `allOf` waits for many.",
        "Exceptions are wrapped in `CompletionException`. Handle them with `exceptionally` or `handle`, and add a timeout with `orTimeout` so a stuck downstream cannot hold the request forever.",
      ],
    ],
    [
      "code",
      "Fan-out to two services with a timeout",
      `
CompletableFuture<Vehicle> vehicle = supplyAsync(() -> vehicleApi.get(id), ioPool);
CompletableFuture<Trip> trip = supplyAsync(() -> tripApi.lastTrip(id), ioPool);

VehicleView view = vehicle.thenCombine(trip, VehicleView::new)
    .orTimeout(800, TimeUnit.MILLISECONDS)
    .exceptionally(ex -> VehicleView.partial(id))   // degrade instead of failing
    .join();`,
    ],

    ["h", "Virtual threads (Java 21): what really changes"],
    [
      "p",
      "A platform thread is a wrapper over an OS thread: about 1 MB of stack and expensive to create, so we pool them. A **virtual thread** is scheduled by the JVM on a small pool of carrier threads. When it blocks on IO, the JVM unmounts it and the carrier runs another virtual thread. You can have **millions** of them.",
    ],
    [
      "ul",
      [
        "They make the simple **thread-per-request, blocking** style scale like reactive code for IO-bound work. In Spring Boot 3.2+ one property turns it on: `spring.threads.virtual.enabled=true`.",
        "They do **not** make CPU-bound code faster. CPU work still needs CPU cores.",
        "**Do not pool virtual threads.** Create one per task (`Executors.newVirtualThreadPerTaskExecutor()`). To limit access to a scarce resource, use a `Semaphore`, not a small pool.",
        "**Pinning**: in Java 21–23, blocking inside a `synchronized` block keeps the virtual thread stuck to its carrier. Replace long `synchronized` sections that do IO with `ReentrantLock`. (Java 24, JEP 491, removes most of this pinning.)",
        "The real limit moves to your **downstream**: 10,000 virtual threads hitting a DB pool of 20 connections will wait on the pool. Size pools and set timeouts.",
      ],
    ],

    ["h", "Deadlocks and how I find them"],
    [
      "p",
      "A deadlock needs four things at once: mutual exclusion, hold-and-wait, no preemption and a circular wait. The practical fix is to break the circle: **always take locks in the same global order**, or use `tryLock` with a timeout. To find one in production, take a thread dump (`jcmd <pid> Thread.print` or `jstack`). The JVM prints ‘Found one Java-level deadlock’ with the exact threads and locks.",
    ],
    [
      "interview",
      [
        "**Q: Difference between `volatile` and `synchronized`?** `volatile` gives visibility and ordering for one variable. `synchronized` gives visibility *and* mutual exclusion, so compound actions are atomic.",
        "**Q: Why is double-checked locking broken without volatile?** The reference can be published before the constructor writes are visible, so another thread sees a half-built object. `volatile` on the field fixes it.",
        "**Q: When would you not use virtual threads?** CPU-heavy work, code that holds `synchronized` locks during IO on Java 21, and libraries that rely on `ThreadLocal` caches sized for a small number of threads.",
      ],
    ],
  ],
};

const springInternals = {
  id: "spring-boot-internals",
  title: "Spring Boot under the hood: auto-configuration, proxies and transactions",
  summary:
    "What actually happens between `SpringApplication.run()` and the first request, why `@Transactional` silently does nothing in some methods, and how to avoid the N+1 query problem and connection-pool exhaustion.",
  tags: ["Spring Boot", "JPA", "Transactions"],
  body: [
    ["h", "What happens at startup"],
    [
      "flow",
      ["Create ApplicationContext", "Load properties and profiles", "Scan @Components", "Apply auto-configuration", "Create beans + post-processors", "Start web server", "Run CommandLineRunners"],
    ],
    [
      "p",
      "`@SpringBootApplication` is three annotations: `@SpringBootConfiguration`, `@ComponentScan` (scan the package of this class and below), and `@EnableAutoConfiguration`. The last one is where the ‘magic’ lives.",
    ],

    ["h", "Auto-configuration is just conditional beans"],
    [
      "p",
      "Spring Boot ships hundreds of configuration classes listed in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`. Each one is guarded by conditions, so it only applies when it makes sense:",
    ],
    [
      "table",
      ["Condition", "Meaning"],
      [
        ["`@ConditionalOnClass`", "Apply only if a class is on the classpath (e.g. a MongoDB driver)"],
        ["`@ConditionalOnMissingBean`", "Apply only if *you* did not define this bean yourself"],
        ["`@ConditionalOnProperty`", "Apply only if a property has a value"],
        ["`@ConditionalOnWebApplication`", "Apply only in a web app"],
      ],
    ],
    [
      "p",
      "`@ConditionalOnMissingBean` is the key design idea: **your bean always wins**. Define your own `ObjectMapper` or `DataSource` and Boot backs off. To see what was applied and why, start with `--debug` and read the *conditions evaluation report*, or use the actuator `conditions` endpoint.",
    ],

    ["h", "Bean lifecycle and where proxies come from"],
    [
      "ol",
      [
        "Instantiate the bean (constructor injection happens here; prefer it, so fields can be `final`).",
        "Inject remaining dependencies.",
        "`BeanPostProcessor.postProcessBeforeInitialization`.",
        "`@PostConstruct` / `afterPropertiesSet()`.",
        "`BeanPostProcessor.postProcessAfterInitialization` — **this is where AOP proxies are created** for `@Transactional`, `@Async`, `@Cacheable`, `@Retryable`.",
        "On shutdown: `@PreDestroy`.",
      ],
    ],
    [
      "p",
      "So the object other beans receive is often not your class but a **proxy** around it (a CGLIB subclass by default in Boot). The proxy starts a transaction, calls your method, then commits or rolls back.",
    ],

    ["h", "Why @Transactional sometimes does nothing"],
    [
      "p",
      "Because the logic lives in the proxy, anything that bypasses the proxy bypasses the transaction:",
    ],
    [
      "ul",
      [
        "**Self-invocation**: method `a()` calls `this.b()` in the same class. The call never goes through the proxy, so `@Transactional` on `b()` is ignored. Fix: move `b()` to another bean, or restructure.",
        "**Private or final methods**: the CGLIB proxy cannot override them.",
        "**Checked exceptions do not roll back by default.** Only `RuntimeException` and `Error` do. Use `@Transactional(rollbackFor = Exception.class)` if needed.",
        "**Catching the exception inside** the method means the proxy sees a normal return and commits.",
        "**Calling from a non-Spring object** created with `new`.",
      ],
    ],
    [
      "code",
      "The self-invocation trap",
      `
@Service
class ReportService {
  public void generateAll(List<Long> ids) {
    ids.forEach(this::generateOne);     // NOT through the proxy → no new transaction
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void generateOne(Long id) { ... }
}
// Fix: put generateOne() in a separate @Service and inject it.`,
    ],
    [
      "table",
      ["Propagation", "Behaviour"],
      [
        ["`REQUIRED` (default)", "Join the current transaction or start one"],
        ["`REQUIRES_NEW`", "Suspend the current one and start a fresh one (e.g. audit log that must survive a rollback)"],
        ["`MANDATORY`", "Fail if there is no transaction"],
        ["`NOT_SUPPORTED`", "Run without a transaction, suspending any current one"],
      ],
    ],
    [
      "tip",
      "Keep transactions short. Never call a slow HTTP API inside `@Transactional`: the DB connection is held the whole time, and a slow downstream quickly exhausts the connection pool.",
    ],

    ["h", "JPA and the N+1 query problem"],
    [
      "p",
      "Load 100 orders, then touch `order.getItems()` in a loop, and Hibernate runs 1 query for orders plus 100 queries for items. In logs it looks harmless; under load it is the most common reason a JPA endpoint is slow.",
    ],
    [
      "ul",
      [
        "**Detect**: turn on SQL logging in tests or count statements (Hibernate statistics). One request should produce a predictable number of queries.",
        "**Fix with a fetch join** (`JOIN FETCH`) or an `@EntityGraph` for that use case.",
        "**Batch fetching**: `hibernate.default_batch_fetch_size=50` turns N lazy loads into N/50 `IN (...)` queries.",
        "**Projections/DTOs** for read-only screens: select only the columns you show.",
        "Keep associations `LAZY` by default; `EAGER` on `@ManyToOne` is the default in JPA and a frequent hidden N+1 source.",
        "Disable `spring.jpa.open-in-view` so lazy loading cannot silently happen during JSON serialization in the controller.",
      ],
    ],

    ["h", "Connection pool: the number that decides throughput"],
    [
      "p",
      "Spring Boot uses **HikariCP**. Every request that touches the DB borrows a connection. If all are busy, the next request waits up to `connectionTimeout` (30 s by default) and then fails. A bigger pool is not automatically better: the database has its own CPU and lock limits. A good starting point is small (10–20) and grow only with measurements.",
    ],
    [
      "code",
      "application.yml",
      `
spring:
  datasource:
    hikari:
      maximum-pool-size: 20
      minimum-idle: 5
      connection-timeout: 3000      # fail fast instead of piling up requests
      max-lifetime: 1500000         # below the DB / proxy idle timeout
  jpa:
    open-in-view: false
    properties:
      hibernate.default_batch_fetch_size: 50
  threads:
    virtual:
      enabled: true                 # Java 21+, Spring Boot 3.2+
server:
  shutdown: graceful`,
    ],
    [
      "p",
      "Watch these pool metrics in Grafana: `hikaricp_connections_active`, `hikaricp_connections_pending` and `hikaricp_connections_acquire_seconds`. Pending above zero for long periods means the pool or the database is the bottleneck.",
    ],

    ["h", "Production readiness checklist"],
    [
      "ul",
      [
        "Actuator with `health`, `info`, `prometheus` exposed (and protected); separate **liveness** and **readiness** groups for Kubernetes.",
        "`server.shutdown=graceful` so in-flight requests finish during a rolling deploy.",
        "Externalised config per environment; secrets from a secret store, never committed.",
        "Timeouts on every outgoing call (`RestClient`/`WebClient`, Kafka, Mongo), not just the defaults.",
        "Structured logs with a correlation/trace id on every line.",
        "Global exception handler (`@RestControllerAdvice`) returning consistent error bodies (RFC 7807 `ProblemDetail`).",
      ],
    ],
    [
      "interview",
      [
        "**Q: How does Spring Boot decide to create a DataSource?** Auto-configuration is conditional: a JDBC driver on the classpath + `spring.datasource.url` + no user-defined `DataSource` bean.",
        "**Q: `@Transactional` on a private method?** Ignored. The proxy cannot intercept private methods, and self-calls bypass the proxy.",
        "**Q: Field vs constructor injection?** Constructor: dependencies are explicit, fields can be `final`, easy to unit test without Spring, and circular dependencies fail fast.",
      ],
    ],
  ],
};

const resilience = {
  id: "resilient-microservices",
  title: "Microservices that survive production: timeouts, retries, idempotency and sagas",
  summary:
    "The patterns I use so that one slow service does not take the whole platform down: timeout budgets, retries with jitter, circuit breakers, bulkheads, idempotency keys and the transactional outbox.",
  tags: ["Microservices", "Resilience", "Design"],
  body: [
    ["h", "The real problem: partial failure"],
    [
      "p",
      "In a monolith a method call either works or throws. Across a network, a call can also be **slow**, succeed but lose the response, or be delivered twice. Most outages I have seen were not a service being down; they were a service being **slow**, and callers waiting on it until their own threads and connection pools ran out. Failure spreads backwards through the call chain.",
    ],
    ["flow", ["Downstream gets slow", "Caller threads wait", "Caller pool exhausted", "Caller's callers wait", "Whole platform stalls"]],

    ["h", "1. Timeouts and a timeout budget"],
    [
      "p",
      "Every network call needs a **connect timeout** and a **read timeout**. Defaults are often infinite or very long. Use a budget: if the API gateway gives a request 2 seconds, the service should not spend 5 seconds waiting on one dependency.",
    ],
    [
      "ul",
      [
        "Set the timeout from the dependency’s real latency, about p99 plus a margin, not a round number.",
        "Pass a deadline downstream (for example a header with remaining time) so deep calls stop early.",
        "Timeouts also belong on DB queries, Kafka produce calls and pool acquisition.",
      ],
    ],

    ["h", "2. Retries — with backoff, jitter and a limit"],
    [
      "p",
      "Retries fix short glitches but can turn a small problem into an outage: if 1,000 clients retry 3 times immediately, a struggling service suddenly receives 4,000 requests. Rules I follow:",
    ],
    [
      "ul",
      [
        "Retry only **safe** errors: timeouts, 503, connection reset. Never retry 400 or validation errors.",
        "Retry only **idempotent** operations, or make them idempotent first (see below).",
        "Use **exponential backoff with jitter**: 100 ms, 200 ms, 400 ms… each with a random spread, so clients do not retry in sync.",
        "Retry in **one layer only**. Retries in the gateway, the service and the client library multiply each other (3 × 3 × 3 = 27 calls).",
      ],
    ],

    ["h", "3. Circuit breaker"],
    [
      "p",
      "A circuit breaker watches the failure rate of a dependency. If it crosses a threshold, it **opens** and fails calls immediately, without waiting, giving the dependency time to recover. After a wait it goes **half-open** and lets a few trial calls through; if they succeed it closes again.",
    ],
    ["flow", ["CLOSED: calls pass, failures counted", "OPEN: fail fast, return fallback", "HALF-OPEN: few trial calls", "CLOSED again (or back to OPEN)"]],
    [
      "code",
      "Resilience4j with Spring Boot",
      `
@CircuitBreaker(name = "tripApi", fallbackMethod = "cachedTrips")
@Retry(name = "tripApi")
@TimeLimiter(name = "tripApi")
public CompletableFuture<List<Trip>> trips(String vehicleId) {
  return CompletableFuture.supplyAsync(() -> tripClient.trips(vehicleId), ioPool);
}

private CompletableFuture<List<Trip>> cachedTrips(String vehicleId, Throwable ex) {
  return CompletableFuture.completedFuture(tripCache.getOrDefault(vehicleId, List.of()));
}`,
    ],

    ["h", "4. Bulkheads"],
    [
      "p",
      "Named after the walls inside a ship: one flooded room should not sink the ship. Give each dependency its **own** limited pool or semaphore. If the reporting API hangs, only its 20 threads are stuck; live tracking calls still have their own capacity. With virtual threads, a `Semaphore` per dependency is the simplest bulkhead.",
    ],

    ["h", "5. Idempotency: making ‘twice’ safe"],
    [
      "p",
      "Networks deliver at least once. A client times out, retries, and the server processes the same payment or the same command twice. The fix is an **idempotency key**:",
    ],
    [
      "ol",
      [
        "The client sends a unique key with the request (e.g. `Idempotency-Key: <uuid>`).",
        "The server stores the key with the result, using a **unique index** so two parallel requests cannot both insert.",
        "If the key is seen again, return the stored result instead of doing the work again.",
      ],
    ],
    [
      "p",
      "The same idea applies to event consumers: store processed event ids, or design the write as an upsert keyed by a natural id (device id + timestamp), so replaying a message changes nothing.",
    ],

    ["h", "6. The dual-write problem and the transactional outbox"],
    [
      "p",
      "A service saves an order in its database and then publishes `OrderCreated` to Kafka. If the app crashes between the two, the DB has the order but nobody hears about it. If you publish first and the DB write fails, others hear about an order that does not exist. You cannot put a DB and Kafka in one ACID transaction.",
    ],
    [
      "p",
      "**Transactional outbox**: in the **same DB transaction**, write the business row *and* an `outbox` row describing the event. A separate relay (a poller, or CDC like Debezium reading the DB log) publishes outbox rows to Kafka and marks them sent. Delivery becomes at-least-once, so consumers must be idempotent — which they already are, from step 5.",
    ],
    ["flow", ["Business row + outbox row (one transaction)", "Relay / CDC reads outbox", "Publish to Kafka", "Idempotent consumers"]],

    ["h", "7. Sagas for business transactions across services"],
    [
      "p",
      "When a business flow spans services (book trip → assign vehicle → notify driver), there is no distributed rollback. A **saga** is a sequence of local transactions; if a step fails, earlier steps are undone with **compensating actions** (release the vehicle, cancel the booking).",
    ],
    [
      "table",
      ["Style", "How", "Good when"],
      [
        ["Choreography", "Each service reacts to events and emits the next", "Few steps, simple flow"],
        ["Orchestration", "A central orchestrator tells each service what to do", "Many steps, need visibility and timeouts"],
      ],
    ],

    ["h", "Putting it together"],
    [
      "table",
      ["Pattern", "Protects against"],
      [
        ["Timeouts", "Waiting forever on a slow dependency"],
        ["Retry + backoff + jitter", "Short glitches, without a retry storm"],
        ["Circuit breaker", "Hammering a failing service; long waits"],
        ["Bulkhead", "One dependency using all threads"],
        ["Idempotency key", "Duplicate processing from retries"],
        ["Outbox", "Lost or phantom events (dual write)"],
        ["Saga", "Inconsistent state across services"],
      ],
    ],
    [
      "interview",
      [
        "**Q: Retry or circuit breaker first?** Circuit breaker outside, retry inside: retries handle a single glitch; if failures continue the breaker opens and stops all retries.",
        "**Q: How do you get exactly-once between a DB and Kafka?** You don’t, end-to-end. You use the outbox for reliable at-least-once publishing and idempotent consumers, which gives exactly-once *effect*.",
        "**Q: Two services need the same data. Shared database?** No — it couples deployments and schemas. Each service owns its data and shares it through APIs or events.",
      ],
    ],
  ],
};

export default [jvmGc, concurrency, springInternals, resilience];
