// AWS, Docker, Kubernetes and observability deep-dive notes. Block format: see java.js.

const aws = {
  id: "aws-for-backend-engineers",
  title: "AWS for backend engineers: networking, load balancers, S3 and IAM",
  summary:
    "The AWS pieces a backend developer touches every week: how a VPC is laid out, security groups vs NACLs, ALB vs NLB (and why raw TCP devices need an NLB), S3 storage classes and lifecycle, and IAM roles done right.",
  tags: ["AWS", "Networking", "Security"],
  body: [
    ["h", "The VPC: your private network in AWS"],
    [
      "p",
      "A VPC is an isolated network with an IP range (for example a /16). You split it into **subnets**, each living in one Availability Zone. What makes a subnet ‘public’ or ‘private’ is only its **route table**:",
    ],
    [
      "table",
      ["Subnet", "Default route", "What goes here"],
      [
        ["Public", "`0.0.0.0/0 → Internet Gateway`", "Load balancers, NAT gateway, bastion (if any)"],
        ["Private", "`0.0.0.0/0 → NAT Gateway`", "Application servers, containers"],
        ["Isolated / data", "No internet route", "Databases, caches"],
      ],
    ],
    [
      "ul",
      [
        "Spread every tier across **at least two AZs**. An AZ outage is rare but real, and many managed services require it.",
        "A **NAT gateway** lets private instances call out (package updates, external APIs) while nobody can connect in. It costs per hour *and* per GB — heavy traffic to S3 through NAT is a classic surprise bill.",
        "Use **VPC endpoints**: a gateway endpoint for S3 (free) keeps S3 traffic inside AWS and off the NAT gateway.",
      ],
    ],

    ["h", "Security groups vs network ACLs"],
    [
      "table",
      ["", "Security group", "Network ACL"],
      [
        ["Attached to", "Network interface (instance, pod, LB)", "Subnet"],
        ["State", "**Stateful** — reply traffic is allowed automatically", "**Stateless** — must allow both directions, incl. ephemeral ports"],
        ["Rules", "Allow only", "Allow and deny, evaluated in number order"],
        ["Typical use", "Main firewall: ‘app SG accepts 8080 only from the LB SG’", "Coarse subnet-level blocks"],
      ],
    ],
    [
      "tip",
      "Reference **security groups instead of IP ranges**: ‘database SG allows 5432 from app SG’. It keeps working when instances and pods change IPs.",
    ],

    ["h", "ALB vs NLB"],
    [
      "table",
      ["", "Application LB (layer 7)", "Network LB (layer 4)"],
      [
        ["Understands", "HTTP/HTTPS, WebSocket, gRPC", "Raw TCP, UDP, TLS"],
        ["Routing", "By path, host, headers", "By port only"],
        ["Client IP", "In `X-Forwarded-For` header", "Preserved (or via Proxy Protocol)"],
        ["Static IP", "No", "Yes, one per AZ (or Elastic IP)"],
        ["Good for", "REST APIs, web apps", "IoT devices, binary protocols, media/UDP, very high connection counts"],
      ],
    ],
    [
      "p",
      "GPS devices speaking a binary protocol over TCP cannot go through an ALB — it expects HTTP. They need an **NLB**. An NLB also gives stable IPs, which matters because many devices are configured once with a fixed server address. For long-lived device connections, check the NLB **idle timeout** and make sure devices send heartbeats more often than that.",
    ],

    ["h", "EC2 basics that still matter"],
    [
      "ul",
      [
        "Instance families: general purpose (`m`), compute (`c`), memory (`r`), burstable (`t`). **Burstable** instances run out of CPU credits under steady load — fine for dev, risky for a busy server.",
        "Graviton (ARM) instances usually cost less for the same performance; Java runs well on them, but build multi-arch images.",
        "**Auto Scaling groups** + launch templates for stateless fleets; scale on a metric that reflects load (CPU, request count, queue lag).",
        "Prefer **SSM Session Manager** over open SSH ports: no port 22, access controlled by IAM and logged.",
      ],
    ],

    ["h", "S3: more than a file bucket"],
    [
      "ul",
      [
        "Object storage with 11 nines of durability; objects are immutable — ‘update’ means replace. Strong read-after-write consistency since 2020.",
        "Performance scales **per prefix** (thousands of requests per second per prefix), so spread hot data across prefixes.",
        "Large uploads: **multipart upload** (parallel parts, retry one part). Add a lifecycle rule to abort incomplete uploads, or you pay for invisible parts.",
        "Give browsers temporary **pre-signed URLs** for uploads/downloads instead of streaming files through your API.",
      ],
    ],
    [
      "table",
      ["Storage class", "Use"],
      [
        ["Standard", "Hot data, frequent access"],
        ["Intelligent-Tiering", "Unknown or changing access patterns"],
        ["Standard-IA / One Zone-IA", "Accessed rarely but needed fast (retrieval fee)"],
        ["Glacier Instant / Flexible / Deep Archive", "Archives; cheaper storage, slower and paid retrieval"],
      ],
    ],
    [
      "p",
      "A **lifecycle policy** moves data between classes automatically — for example, video clips to IA after 30 days and to Glacier after 180, and raw exports deleted after a year.",
    ],

    ["h", "IAM: least privilege without pain"],
    [
      "ul",
      [
        "**Never put access keys in code or images.** Workloads get credentials from **roles**: an instance profile on EC2, **IRSA / EKS Pod Identity** on Kubernetes. Credentials are temporary and rotate automatically.",
        "Write narrow policies: specific actions on specific resources (`s3:GetObject` on `arn:aws:s3:::reports-bucket/exports/*`), not `s3:*` on `*`.",
        "Use conditions (source VPC endpoint, tags) for sensitive buckets, and block public access at the account level.",
        "Secrets (DB passwords, API keys) in **Secrets Manager** or **SSM Parameter Store**, loaded at startup.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Private instance cannot reach the internet. What do you check?** Route table has `0.0.0.0/0` to a NAT gateway, the NAT is in a public subnet with an IGW route, and SG/NACL allow outbound (NACL also needs inbound ephemeral ports).",
        "**Q: ALB or NLB for a TCP device protocol?** NLB — the ALB only understands HTTP-family protocols.",
        "**Q: How does an app on EKS get S3 access?** IRSA or Pod Identity: the pod’s service account maps to an IAM role; no static keys.",
      ],
    ],
  ],
};

const docker = {
  id: "docker-for-java",
  title: "Docker images for Java services: small, fast to build and safe",
  summary:
    "How layer caching really works, a multi-stage build with Spring Boot layered jars, making the JVM respect container limits, running as non-root, signals and graceful shutdown, and the mistakes that make images slow or insecure.",
  tags: ["Docker", "Java", "Containers"],
  body: [
    ["h", "Images are stacks of cached layers"],
    [
      "p",
      "Each instruction in a Dockerfile (`RUN`, `COPY`, `ADD`) creates a layer. When you rebuild, Docker reuses cached layers until the **first instruction whose input changed**; everything after it is rebuilt. So the order of instructions decides build speed:",
    ],
    [
      "ul",
      [
        "Put what changes **rarely** first (base image, system packages, dependencies) and what changes **often** last (your code).",
        "For Maven, copy `pom.xml` and download dependencies **before** copying `src/`. Then a code change does not re-download the internet.",
        "Use a `.dockerignore` (`target/`, `.git`, `node_modules`) so the build context is small and secrets are not copied in by accident.",
      ],
    ],

    ["h", "Multi-stage build with Spring Boot layered jars"],
    [
      "p",
      "Build with the full JDK and Maven, run with only a JRE. Spring Boot can also split the fat jar into layers (dependencies, loader, snapshot dependencies, application), so a code change only replaces the small application layer when you push and pull.",
    ],
    [
      "code",
      "Dockerfile",
      `
# ---- build stage ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q dependency:go-offline          # cached until pom.xml changes
COPY src ./src
RUN mvn -q package -DskipTests
RUN java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination /layers

# ---- runtime stage ----
FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
USER 10001
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]`,
    ],
    [
      "p",
      "(The `-Djarmode=tools … extract --layers` form is for Spring Boot 3.3+; older versions use `-Djarmode=layertools -jar app.jar extract`.)",
    ],

    ["h", "The JVM inside a container"],
    [
      "ul",
      [
        "Modern JVMs (Java 10+, and 8u191+) read cgroup limits, so heap and CPU count follow the container, not the host. Old JVMs sized the heap from the **host’s** memory and got OOM-killed.",
        "Use `-XX:MaxRAMPercentage` instead of a fixed `-Xmx`, and leave room for off-heap memory (metaspace, threads, direct buffers).",
        "CPU limits matter too: the JVM sizes GC threads and the common fork-join pool from the visible CPU count. A 0.5 CPU limit means 1 visible CPU, which can push the JVM to Serial GC. Give JVM services at least 1–2 CPUs or set the collector explicitly.",
        "Startup is slow on tiny CPU limits because JIT and class loading are CPU-heavy. Class Data Sharing (AppCDS) or Spring AOT can help.",
      ],
    ],

    ["h", "PID 1, signals and graceful shutdown"],
    [
      "p",
      "`docker stop` (and Kubernetes) sends **SIGTERM**, waits (10 s in Docker, 30 s default in Kubernetes), then sends SIGKILL. Your process must receive SIGTERM and shut down cleanly: stop taking new work, finish in-flight requests, commit Kafka offsets, close connections.",
    ],
    [
      "ul",
      [
        "Use the **exec form** `ENTRYPOINT [\"java\", ...]`. The shell form (`ENTRYPOINT java -jar app.jar`) runs under `/bin/sh`, which does not forward SIGTERM — your app is killed hard every time.",
        "If you need a shell script wrapper, end it with `exec java ...` so Java replaces the shell as PID 1.",
        "In Spring Boot set `server.shutdown=graceful` and `spring.lifecycle.timeout-per-shutdown-phase`.",
      ],
    ],

    ["h", "Security basics"],
    [
      "ul",
      [
        "**Run as non-root** (`USER`). A container breakout as root is much worse.",
        "Small base images (JRE-only, or distroless) mean fewer packages and fewer CVEs. Scan images in CI (Trivy, ECR scanning).",
        "**Never bake secrets** into images — `ENV DB_PASSWORD=...` or a copied `.env` file stays in the layer history forever, even if a later layer deletes it. Pass secrets at runtime.",
        "Pin base image versions (or digests) so builds are reproducible.",
        "Use a read-only root filesystem where possible and mount a writable volume only for logs/dumps.",
      ],
    ],

    ["h", "Health checks and logs"],
    [
      "ul",
      [
        "Log to **stdout/stderr**, not files inside the container; the platform collects them.",
        "Expose a health endpoint (Actuator) and let the orchestrator check it. In Kubernetes use probes rather than the Dockerfile `HEALTHCHECK`.",
        "Use Docker Compose locally to run the app with its dependencies (MongoDB, Kafka, Redis) the same way every time.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Why does my container take 30 seconds to stop?** The app never receives SIGTERM (shell-form entrypoint) or ignores it, so the platform waits and then kills it.",
        "**Q: How do you make Docker builds faster?** Order layers from least to most changing, cache dependencies separately, multi-stage builds, and a small build context.",
        "**Q: Java app OOM-killed in a container but heap looks fine?** Total memory = heap + off-heap. Lower `MaxRAMPercentage`, check direct memory and thread count.",
      ],
    ],
  ],
};

const k8s = {
  id: "kubernetes-for-java-services",
  title: "Kubernetes for JVM services: probes, resources, rollouts and EKS",
  summary:
    "The Kubernetes settings that decide whether a Java service is stable: liveness vs readiness vs startup probes, requests and limits for the JVM, zero-downtime rolling updates, autoscaling, config and secrets, and running long-lived TCP/UDP workloads on EKS.",
  tags: ["Kubernetes", "EKS", "Deployment"],
  body: [
    ["h", "The objects that matter for a service"],
    [
      "table",
      ["Object", "Job"],
      [
        ["Deployment", "Desired number of identical pods; manages rolling updates via ReplicaSets"],
        ["Service", "Stable virtual IP and DNS name in front of changing pod IPs (ClusterIP, NodePort, LoadBalancer)"],
        ["Ingress / Gateway", "HTTP routing from outside to services (on EKS usually via the AWS Load Balancer Controller → ALB)"],
        ["ConfigMap / Secret", "Configuration and sensitive values injected as env vars or files"],
        ["HorizontalPodAutoscaler", "Changes replica count from metrics"],
        ["PodDisruptionBudget", "Keeps a minimum number of pods up during node maintenance"],
        ["StatefulSet", "Pods with stable identity and storage (databases, brokers)"],
      ],
    ],

    ["h", "Three probes, three different questions"],
    [
      "table",
      ["Probe", "Question", "On failure"],
      [
        ["startupProbe", "Has the app finished starting?", "Other probes wait; after the limit the container restarts"],
        ["readinessProbe", "Should this pod receive traffic now?", "Removed from Service endpoints — **not** restarted"],
        ["livenessProbe", "Is the process stuck beyond recovery?", "Container is **restarted**"],
      ],
    ],
    [
      "warn",
      [
        "**Never check dependencies in the liveness probe.** If the database is down and liveness calls the DB, Kubernetes restarts every pod in a loop — and the outage gets worse. Dependencies belong (carefully) in readiness, or nowhere.",
        "A JVM can take 20–60 s to start. Without a startupProbe, an aggressive liveness probe kills it before it is ready, forever.",
      ],
    ],
    [
      "code",
      "Probes and resources for a Spring Boot pod",
      `
containers:
  - name: api
    image: registry.example/api:1.4.2
    ports: [{ containerPort: 8080 }]
    resources:
      requests: { cpu: "500m", memory: "1Gi" }
      limits:   { memory: "1Gi" }          # memory limit = request; no CPU limit (see below)
    env:
      - name: JAVA_TOOL_OPTIONS
        value: "-XX:MaxRAMPercentage=70"
    startupProbe:
      httpGet: { path: /actuator/health/liveness, port: 8080 }
      periodSeconds: 5
      failureThreshold: 30                 # up to 150 s to start
    readinessProbe:
      httpGet: { path: /actuator/health/readiness, port: 8080 }
      periodSeconds: 5
    livenessProbe:
      httpGet: { path: /actuator/health/liveness, port: 8080 }
      periodSeconds: 10
      failureThreshold: 3
    lifecycle:
      preStop:
        exec: { command: ["sleep", "10"] }  # let endpoints update before SIGTERM
terminationGracePeriodSeconds: 45`,
    ],

    ["h", "Requests, limits and the JVM"],
    [
      "ul",
      [
        "**Requests** are what the scheduler reserves; **limits** are the hard cap.",
        "**Memory limit**: going over it means an instant OOM kill (exit 137). For JVMs I set memory request = limit and size the heap as a percentage of it.",
        "**CPU limit**: going over it means **throttling**, not killing. A JVM doing GC or JIT can be throttled hard, which shows up as random latency spikes. Many teams set a CPU *request* but no CPU *limit* for latency-sensitive services; if you must limit, watch the throttling metric (`container_cpu_cfs_throttled_periods_total`).",
        "QoS: request = limit for everything gives the *Guaranteed* class, the last to be evicted under node pressure.",
      ],
    ],

    ["h", "Zero-downtime rolling updates"],
    [
      "p",
      "A rolling update creates new pods and deletes old ones step by step (`maxSurge`, `maxUnavailable`). Requests still fail during deploys unless shutdown is handled, because removing a pod from the load balancer and sending it SIGTERM happen **in parallel**:",
    ],
    [
      "ol",
      [
        "Pod is marked terminating → removal from endpoints starts (takes a few seconds to reach every node and LB).",
        "At the same time `preStop` runs. A short `sleep` gives the removal time to spread, so no new requests arrive at a dying pod.",
        "SIGTERM → Spring’s graceful shutdown finishes in-flight requests.",
        "After `terminationGracePeriodSeconds`, anything still running is killed.",
      ],
    ],
    [
      "p",
      "Readiness gates the new pods: traffic reaches them only after they report ready, so a broken version stops the rollout instead of taking over. Roll back with `kubectl rollout undo`.",
    ],

    ["h", "Autoscaling"],
    [
      "ul",
      [
        "**HPA** on CPU works for CPU-bound APIs. For consumers, scale on **Kafka lag** or queue depth (KEDA makes this easy). Remember: Kafka consumers cannot usefully exceed the partition count.",
        "**Node autoscaling** (Cluster Autoscaler or Karpenter on EKS) adds nodes when pods cannot be scheduled.",
        "JVM pods start slowly and use extra CPU while warming up; scale a little early and use stabilisation windows so the HPA does not flap.",
      ],
    ],

    ["h", "Config and secrets"],
    [
      "ul",
      [
        "ConfigMaps for non-secret settings; mount as files if you want changes without a restart (the app must reload them).",
        "Kubernetes Secrets are only base64-encoded by default. On EKS enable envelope encryption with KMS, restrict access with RBAC, or sync from AWS Secrets Manager (External Secrets Operator / CSI driver).",
        "AWS access from pods: IRSA or EKS Pod Identity, never keys in Secrets.",
      ],
    ],

    ["h", "Long-lived TCP and UDP workloads (devices and media)"],
    [
      "ul",
      [
        "Expose raw TCP/UDP with a `Service` of type `LoadBalancer` backed by an **NLB**; the AWS Load Balancer Controller can target pod IPs directly.",
        "Thousands of long connections make rollouts slow and noisy: every restart forces devices to reconnect. Roll slowly (`maxUnavailable` small), and make devices and clients reconnect with backoff.",
        "WebRTC media over UDP needs the pod to advertise a reachable public address and a port range; often the simplest is dedicated nodes with `hostNetwork` or a TURN server.",
        "Spread replicas across AZs (`topologySpreadConstraints`) and protect them with a PodDisruptionBudget.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Readiness vs liveness?** Readiness controls traffic; liveness controls restarts. Not ready = removed from the Service. Not live = container restarted.",
        "**Q: Why do I see 502s during every deploy?** The pod gets SIGTERM before load balancers stop sending to it. Add a preStop sleep and graceful shutdown.",
        "**Q: Should a JVM pod have a CPU limit?** Often not: CPU limits throttle GC and JIT and cause latency spikes. Set a correct request; if you limit, monitor throttling.",
      ],
    ],
  ],
};

const observability = {
  id: "observability-grafana",
  title: "Observability that finds problems first: metrics, logs, traces and alerts",
  summary:
    "How I instrument Spring Boot services with Micrometer and Prometheus, which signals to watch (RED and USE), how to build Grafana dashboards people actually use, and how to write alerts that wake you only for real problems.",
  tags: ["Grafana", "Prometheus", "Monitoring"],
  body: [
    ["h", "Monitoring vs observability"],
    [
      "p",
      "Monitoring answers questions you knew to ask (‘is CPU above 80%?’). Observability lets you answer **new** questions during an incident (‘why are only Android users in one region slow since the 14:05 deploy?’). It comes from three signals working together:",
    ],
    [
      "table",
      ["Signal", "Answers", "Tool examples"],
      [
        ["Metrics", "How much, how fast, how often — over time", "Micrometer → Prometheus → Grafana"],
        ["Logs", "What exactly happened in one event", "Structured JSON logs → Loki / ELK / CloudWatch"],
        ["Traces", "Where the time went across services for one request", "OpenTelemetry → Tempo / Jaeger / X-Ray"],
      ],
    ],

    ["h", "What to measure: RED and USE"],
    [
      "ul",
      [
        "**RED** for every service/endpoint: **R**ate (requests/s), **E**rrors (failed requests/s or %), **D**uration (latency percentiles).",
        "**USE** for every resource (CPU, memory, connection pool, thread pool, disk, Kafka consumer): **U**tilisation, **S**aturation (queueing/waiting), **E**rrors.",
        "Plus **business metrics**, which often detect problems first: positions received per minute, active device connections, live streams, alerts sent. A drop in ‘GPS points per minute’ shows a device-side or network problem before any server error does.",
      ],
    ],

    ["h", "Instrumenting Spring Boot"],
    [
      "p",
      "Spring Boot Actuator + `micrometer-registry-prometheus` exposes `/actuator/prometheus` with JVM, HTTP, HikariCP, Kafka client and executor metrics out of the box. Custom metrics take a few lines:",
    ],
    [
      "code",
      "Custom business metrics with Micrometer",
      `
@Component
class TelemetryMetrics {
  private final Counter packets;
  private final Timer decodeTime;

  TelemetryMetrics(MeterRegistry registry, SessionRegistry sessions) {
    packets = Counter.builder("telemetry.packets")
        .tag("protocol", "jt808")              // low-cardinality tags only
        .register(registry);
    decodeTime = Timer.builder("telemetry.decode")
        .publishPercentileHistogram()          // enables histogram_quantile() in Prometheus
        .register(registry);
    Gauge.builder("devices.connected", sessions, SessionRegistry::size).register(registry);
  }
}`,
    ],
    [
      "warn",
      "**Cardinality kills Prometheus.** Every unique label combination is a separate time series. A tag like `deviceId` or `userId` with 50,000 values creates 50,000 series per metric. Use bounded values (protocol, status code, endpoint template); put ids in logs and traces, not metric labels.",
    ],

    ["h", "Percentiles, not averages"],
    [
      "p",
      "An average of 120 ms can hide that 1 in 100 requests takes 4 seconds — and the heaviest users hit that tail most. Track **p50, p95, p99**. Compute them from **histograms** in Prometheus so they can be aggregated across pods (averaging per-pod percentiles is mathematically wrong).",
    ],
    [
      "code",
      "PromQL I use all the time",
      `
# requests per second per endpoint
sum by (uri) (rate(http_server_requests_seconds_count[5m]))

# error ratio
sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
  / sum(rate(http_server_requests_seconds_count[5m]))

# p99 latency across all pods
histogram_quantile(0.99, sum by (le) (rate(http_server_requests_seconds_bucket[5m])))

# DB pool waiting
max(hikaricp_connections_pending)`,
    ],

    ["h", "Dashboards people actually use"],
    [
      "ol",
      [
        "**Top row = health at a glance**: traffic, error rate, p99 latency, and the key business number. Green/red should be obvious in 3 seconds.",
        "**Second row = saturation**: CPU, memory/GC, connection pools, thread pools, Kafka consumer lag.",
        "**Below = drill-down** per endpoint, per protocol, per pod.",
        "Use variables (environment, service, pod) so one dashboard serves every environment.",
        "Add **deploy annotations**: most incidents start right after a change.",
      ],
    ],

    ["h", "Alerts that do not cry wolf"],
    [
      "ul",
      [
        "**Alert on symptoms users feel** (error rate, latency, ‘no data received for 5 minutes’), not on every cause (CPU 85% is not an incident by itself).",
        "Use a `for:` duration so a 20-second spike does not page anyone.",
        "Every alert needs an **owner and a runbook link**: what it means, how to check, how to fix.",
        "Two levels: **page** (act now, user impact) and **ticket** (look today). If an alert never leads to action, delete it.",
        "Alert on **absence**: a metric that stops reporting (`absent()` or a ‘no data’ rule) often means the thing is dead.",
        "Track alert delivery itself — for an alerting product, ‘alerts generated’ vs ‘alerts actually sent’ is a key dashboard.",
      ],
    ],

    ["h", "SLOs and error budgets"],
    [
      "p",
      "An **SLO** is a target like ‘99.5% of position API requests succeed in under 500 ms over 30 days’. The remaining 0.5% is the **error budget**. Alerting on how fast the budget is being burned (burn-rate alerts) catches both sudden outages and slow degradation, with far fewer false alarms than fixed thresholds.",
    ],

    ["h", "Logs and traces that connect"],
    [
      "ul",
      [
        "Structured JSON logs with consistent fields: timestamp, level, service, trace id, and business ids (device id, request id).",
        "Propagate a **trace id** through HTTP headers and Kafka message headers, so one request can be followed across services. Spring Boot 3 + Micrometer Tracing / OpenTelemetry does this automatically.",
        "Link them: a Grafana panel spike → exemplar trace → logs for that trace id.",
        "Never log secrets or full payloads with personal data; mask them.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Average latency is fine but users complain. Why?** Averages hide the tail. Look at p95/p99 from histograms.",
        "**Q: What is high cardinality and why does it matter?** Too many unique label values create too many time series, which slows and can crash Prometheus. Keep ids out of labels.",
        "**Q: What makes a good alert?** User-visible symptom, sustained for a duration, has an owner and a runbook, and always needs action.",
      ],
    ],
  ],
};

export default [aws, docker, k8s, observability];
