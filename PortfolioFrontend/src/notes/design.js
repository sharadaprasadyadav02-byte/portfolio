// System design notes from my own project work. Kept public-safe:
// no hosts, ports, domains, repository names or people.

const netty = {
  id: "netty-multi-protocol-server",
  title: "Designing a TCP server for 25+ GPS device protocols with Netty",
  summary:
    "How I think about a server that keeps thousands of vehicle devices connected over 4G: Netty’s threading model, framing binary protocols, detecting the protocol, avoiding ByteBuf leaks, backpressure, and handing data to Kafka.",
  tags: ["Netty", "TCP", "IoT", "My work"],
  body: [
    ["h", "The problem"],
    [
      "p",
      "Fleet devices (GPS trackers, dashcams, CAN readers) open long-lived TCP connections over mobile networks and send binary packets: login, heartbeat, location, alarms, sensor data. Different manufacturers speak different protocols — some standard like JT/T 808, many vendor-specific. The server must:",
    ],
    [
      "ul",
      [
        "Hold **thousands of concurrent connections** that stay open for days and drop often on bad 4G.",
        "Parse each protocol correctly and **acknowledge** packets the way each device expects, or the device resends and floods the server.",
        "Send **commands down** to a device (cut engine, start video, change interval) on its existing connection.",
        "Never block: one slow database write must not delay other devices.",
      ],
    ],

    ["h", "Why Netty and not a thread per connection"],
    [
      "p",
      "Thread-per-connection with blocking sockets needs one thread (and about 1 MB of stack) per device, and most of those threads sit idle waiting for the next packet. Netty uses **non-blocking IO with an event loop**: a small number of threads (by default 2 × CPU cores) each watch many sockets through the OS selector (epoll on Linux) and only do work when bytes arrive.",
    ],
    [
      "flow",
      ["Boss group accepts connection", "Channel registered to one worker event loop", "Bytes arrive → pipeline handlers", "Business work → separate executor / Kafka"],
    ],
    [
      "p",
      "A channel always stays on the **same event loop thread** for its life, so handlers for one connection run without locks. The golden rule follows directly: **never block an event loop thread** (no JDBC call, no `Thread.sleep`, no slow HTTP). One blocked loop thread freezes every connection assigned to it.",
    ],

    ["h", "The channel pipeline"],
    [
      "p",
      "Each connection has a pipeline of handlers. Inbound bytes flow through decoders to business handlers; outbound messages flow back through encoders.",
    ],
    [
      "flow",
      ["IdleStateHandler", "Protocol detector", "Frame decoder", "Message decoder (bytes → POJO)", "Ack / session handler", "Publish to Kafka"],
    ],
    [
      "code",
      "Pipeline setup (simplified)",
      `
public class DeviceInitializer extends ChannelInitializer<SocketChannel> {
  @Override
  protected void initChannel(SocketChannel ch) {
    ch.pipeline()
      .addLast(new IdleStateHandler(300, 0, 0, TimeUnit.SECONDS)) // no data for 5 min → close
      .addLast(new ProtocolDetector(registry))   // looks at first bytes, installs the right decoders
      .addLast(businessGroup, new SessionHandler(sessions, publisher));
  }
}`,
    ],

    ["h", "Framing: TCP is a byte stream, not messages"],
    [
      "p",
      "This is the first bug everyone writes: assuming one `read` = one packet. TCP can deliver half a packet, or three packets glued together. A **frame decoder** collects bytes until a full frame is available. The right decoder depends on how the protocol marks frames:",
    ],
    [
      "table",
      ["Protocol style", "Netty decoder"],
      [
        ["Fixed header with a length field", "`LengthFieldBasedFrameDecoder` (set offset, length, adjustment)"],
        ["Start/end flag bytes (e.g. 0x7E … 0x7E)", "Custom `ByteToMessageDecoder` or `DelimiterBasedFrameDecoder`"],
        ["Text lines (some trackers send ASCII)", "`LineBasedFrameDecoder`"],
      ],
    ],
    [
      "p",
      "Protocols with flag bytes usually also use **escaping**: if the flag value appears inside the data it is replaced by a two-byte sequence, and the decoder must reverse it before checking the checksum. JT/T 808, for example, escapes `0x7E` and `0x7D` and ends with an XOR check code.",
    ],
    [
      "tip",
      "Always set a **maximum frame length**. A corrupt length field can otherwise make the decoder wait for 2 GB and hold a growing buffer in memory.",
    ],

    ["h", "Detecting the protocol on the same port"],
    [
      "p",
      "Giving every protocol its own port is simple but hard to operate. With a detector handler, the first bytes of a connection decide the protocol (start byte, header pattern, ASCII prefix). The detector then **replaces itself** in the pipeline with that protocol’s decoders, so detection happens once per connection, not once per packet. New protocols plug in as new entries in a registry — that is how a server grows from 5 to 25+ protocols without touching the core.",
    ],

    ["h", "ByteBuf and reference counting"],
    [
      "p",
      "Netty uses **pooled, often direct (off-heap) buffers** for speed. They are **reference counted**, not garbage collected: whoever consumes a `ByteBuf` last must `release()` it. Forget it and direct memory slowly fills until `OutOfDirectMemoryError`.",
    ],
    [
      "ul",
      [
        "Extend `SimpleChannelInboundHandler` (it releases automatically) or release in a `finally` block.",
        "Run tests and staging with `-Dio.netty.leakDetection.level=paranoid`; Netty logs exactly where a leaked buffer was last touched.",
        "Convert to plain Java objects early in the pipeline; business code should never see a `ByteBuf`.",
      ],
    ],

    ["h", "Sessions, acks and commands down to the device"],
    [
      "ul",
      [
        "After login/registration, keep a **session registry**: device id → `Channel`. Remove the entry in `channelInactive`, otherwise the map leaks.",
        "Send protocol acks **in the event loop**, quickly, before the slow work. Devices retransmit if the ack is late.",
        "For commands from the web app, look up the channel and `writeAndFlush`. With several server instances, the command must reach the instance that holds the connection — route via a Kafka topic or a shared registry (Redis) that maps device id → instance.",
        "Use `IdleStateHandler` to close half-dead connections (mobile networks often drop without a TCP FIN).",
      ],
    ],

    ["h", "Backpressure: when downstream is slower than devices"],
    [
      "p",
      "If Kafka or the database slows down, the server must not buffer unlimited data in memory. Options I use:",
    ],
    [
      "ul",
      [
        "Hand decoded messages to a **bounded** queue/executor; when full, stop reading from sockets (`channel.config().setAutoRead(false)`) and resume later. TCP flow control then slows the devices naturally.",
        "On the write side, check `channel.isWritable()` (controlled by write-buffer water marks) before pushing more data to a slow device.",
        "Publish to Kafka asynchronously with batching; the Kafka client’s own buffer (`buffer.memory`) is the next limit, so watch its metrics.",
      ],
    ],

    ["h", "Scaling out"],
    [
      "ul",
      [
        "Several stateless instances behind a **layer-4 (TCP) load balancer**; an HTTP load balancer does not understand raw binary TCP.",
        "Raise OS limits: open files (`ulimit -n`), `somaxconn`, and use the native epoll transport on Linux.",
        "The TCP server only decodes, acks and publishes. Storage, rules, alerts and reports are separate Kafka consumers that scale independently.",
      ],
    ],
    [
      "interview",
      [
        "**Q: What happens if you call the DB inside a Netty handler?** The event loop thread blocks and every connection on that loop stops being served. Offload to a separate executor or publish to Kafka.",
        "**Q: How do you handle partial packets?** With a frame decoder that accumulates bytes until a full frame is present, plus a maximum frame length.",
        "**Q: How do you find a ByteBuf leak?** Netty leak detection at paranoid level in staging, direct memory metrics, and making sure every buffer is released or passed on exactly once.",
      ],
    ],
  ],
};

const video = {
  id: "live-vehicle-video",
  title: "Live video from moving vehicles: building the media server",
  summary:
    "The design behind streaming dashcam video over 4G to a browser: the signalling and media split, rebuilding H.264 frames from device packets, timestamps, keyframes, LL-HLS vs WebRTC, two-way intercom audio, and keeping sessions under control.",
  tags: ["Video", "H.264", "WebRTC", "My work"],
  body: [
    ["h", "The big picture"],
    [
      "p",
      "The goal: an operator clicks a camera on a dashboard and sees live video from a vehicle within a few seconds, and can talk to the driver. The vehicle is on 4G, often moving between towers, and the camera (a mobile DVR) only sends video when asked. I split the system into clear roles:",
    ],
    [
      "table",
      ["Component", "Job"],
      [
        ["Signalling server", "Keeps the device’s control connection, sends ‘start/stop video’ commands, decides who may watch"],
        ["Media server (built by me)", "Accepts the device’s media connection, rebuilds frames, fixes timestamps, publishes a clean stream; runs the intercom audio bridge"],
        ["Stream router (MediaMTX)", "Takes one stream per camera and serves it to many viewers as LL-HLS or WebRTC"],
        ["Browser player", "Plays the stream and shows clear states: connecting, live, offline, busy"],
      ],
    ],
    [
      "flow",
      ["Operator clicks Live", "Backend sends start-video command", "Device opens media connection", "Media server rebuilds & publishes", "Router serves LL-HLS / WebRTC", "Browser plays"],
    ],
    [
      "p",
      "Keeping **signalling** and **media** separate matters: control messages are tiny and must be reliable; media is heavy and needs different scaling, memory tuning and network settings.",
    ],

    ["h", "Inside the device stream"],
    [
      "p",
      "Many fleet DVRs use the JT/T 1078 standard. The device does not send a ready-made video file; it sends an RTP-like stream of small packets over TCP. Each packet header tells you the channel (camera number), the payload type, a sequence number, a timestamp, the data type (I-frame, P-frame, B-frame, audio) and a **sub-packet mark**: the frame is complete in one packet, or it is the first, a middle, or the last piece of a split frame.",
    ],
    ["h3", "Rebuilding frames"],
    [
      "ol",
      [
        "Frame the TCP stream into packets (find the packet header, read the body length).",
        "Group pieces by channel; start a new frame on ‘first’, append on ‘middle’, finish on ‘last’; an ‘atomic’ packet is a full frame by itself.",
        "If a piece is missing (sequence gap), drop that frame instead of sending corrupt data — and wait for the next **keyframe**, because P-frames depend on earlier frames.",
        "Hand the complete frame (H.264 NAL units) to the publisher.",
      ],
    ],

    ["h", "H.264 basics that decide the design"],
    [
      "ul",
      [
        "**I-frame (keyframe)**: a complete picture. **P/B-frames**: only the changes. A viewer can only start decoding at a keyframe.",
        "**GOP** (group of pictures) = distance between keyframes. If the camera sends a keyframe every 4 seconds, a new viewer may wait up to 4 seconds for the first picture. Caching the latest keyframe (plus SPS/PPS) lets new viewers start instantly.",
        "**SPS and PPS** are small NAL units with decoder settings (resolution, profile). Without them nothing plays; some devices send them only with keyframes.",
        "A stream is a sequence of NAL units separated by start codes (`00 00 00 01`); the NAL type is in the low 5 bits of the first byte (5 = IDR keyframe, 7 = SPS, 8 = PPS).",
      ],
    ],

    ["h", "Timestamps: the silent source of stutter"],
    [
      "p",
      "Mobile networks deliver packets in bursts. If you publish with arrival time, playback jumps and freezes. If you trust device timestamps blindly, a device clock reset or wrap-around breaks the stream. What works:",
    ],
    [
      "ul",
      [
        "Use device timestamps for **spacing** between frames, but rebase them to a monotonic clock that starts at zero for each session.",
        "Detect jumps (backwards or huge forward gaps) and re-anchor instead of passing them on.",
        "Keep audio and video on the same time base so intercom audio stays in sync.",
      ],
    ],

    ["h", "Delivery to the browser: LL-HLS vs WebRTC"],
    [
      "table",
      ["", "LL-HLS", "WebRTC"],
      [
        ["Typical delay", "About 2–4 seconds", "Under 1 second"],
        ["Transport", "HTTP (CDN and firewall friendly)", "UDP (needs ICE/STUN, sometimes TURN)"],
        ["Scaling to many viewers", "Easy, cacheable", "Harder, per-viewer connections"],
        ["Best for", "Watching live video", "Two-way talk, very low delay"],
      ],
    ],
    [
      "p",
      "I used **LL-HLS for viewing** (works everywhere, survives bad networks) and **WebRTC for the intercom**, where a 3-second delay would make a conversation impossible. The stream router (MediaMTX) converts one published stream into both, so the media server publishes once and does not care how many people watch.",
    ],

    ["h", "Two-way intercom"],
    [
      "ul",
      [
        "Driver → operator: device audio arrives in a telephony codec (G.711 or G.726 family), is decoded, cleaned (noise suppression), re-encoded (Opus for WebRTC, AAC for HLS) and published.",
        "Operator → driver: browser microphone audio goes up over WebRTC, is converted to the device’s codec and packet format, and is sent down the device’s media connection.",
        "Many devices cannot stream video and talk at the same time on one channel, so the signalling server **pauses live video while talking** and resumes it afterwards.",
      ],
    ],

    ["h", "Sessions, limits and cost control"],
    [
      "ul",
      [
        "**One device stream, many viewers**: the second viewer joins the existing stream instead of triggering another request to the vehicle (4G data costs money).",
        "**Idle shutdown**: when the last viewer leaves, stop the device stream after a short grace period.",
        "**Concurrency rules**: who may watch or talk to a vehicle at the same time; clear ‘busy’ errors in the UI instead of a black screen.",
        "Timeouts at every step (command sent → device connects → first keyframe), each mapped to a clear UI state: device offline, no signal, camera not responding.",
      ],
    ],

    ["h", "Running it"],
    [
      "ul",
      [
        "Containerised with Docker; media workloads need **raw TCP and UDP ports**, so the network layer is a layer-4 load balancer, and WebRTC needs a correct public candidate address (or a TURN server) to work behind NAT.",
        "Moved from fixed EC2 instances toward Kubernetes (EKS), where long-lived TCP/UDP media connections need careful pod draining during deploys.",
        "Grafana dashboards: active device streams, viewers, frames rebuilt/dropped, sequence gaps, time to first frame, and alerts when they drift.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Why does a new viewer see a black screen for a few seconds?** They must wait for the next keyframe. Cache the last keyframe with SPS/PPS, or ask the device for a shorter GOP.",
        "**Q: HLS or WebRTC?** HLS for scalable one-way viewing with a few seconds of delay; WebRTC for sub-second, two-way use like intercom.",
        "**Q: How do you keep 4G data cost under control?** One upstream per camera shared by all viewers, idle shutdown, and limits on concurrent sessions.",
      ],
    ],
  ],
};

const dataLake = {
  id: "fleet-analytics-data-lake",
  title: "From MongoDB to a data lake: Parquet, DuckDB and fast fleet reports",
  summary:
    "Why heavy reports should not run on the operational database, how I moved months of telemetry to Parquet on S3, partitioning and file sizing, DuckDB/DuckLake for querying, and making pipelines safe to re-run.",
  tags: ["Data engineering", "Parquet", "DuckDB", "My work"],
  body: [
    ["h", "Why move reports off MongoDB"],
    [
      "p",
      "The operational database is tuned for the live app: latest position, current alarms, small reads and fast writes. Fleet reports are different — ‘distance, idle time and fuel for 500 vehicles over 90 days’ scans millions of documents. Running that on the same cluster competes with live tracking for CPU, cache and disk. The fix is the classic split: **OLTP for the app, an analytical store for reports**.",
    ],
    [
      "table",
      ["", "Row/document store (OLTP)", "Columnar files (OLAP)"],
      [
        ["Reads", "A few whole records", "Few columns across millions of rows"],
        ["Writes", "Constant small writes", "Large batch appends"],
        ["Compression", "Moderate", "Very high (similar values stored together)"],
        ["Example", "MongoDB, PostgreSQL", "Parquet + DuckDB, warehouses"],
      ],
    ],

    ["h", "Why Parquet"],
    [
      "ul",
      [
        "**Columnar**: a query that needs `speed` and `ts` reads only those two columns, not the whole record.",
        "**Compression and encoding** per column (dictionary, run-length, delta) — telemetry often shrinks 5–10× compared to the raw JSON.",
        "**Row groups with min/max statistics**: a reader can skip entire chunks whose `ts` range does not match the filter (predicate pushdown).",
        "An open format: DuckDB, Spark, Athena, Python and Java can all read it, so no vendor lock-in.",
      ],
    ],

    ["h", "Layout on S3: partitioning and file size"],
    [
      "p",
      "Files are organised in folders named after partition values (Hive style), so a query for one month only lists and reads that month:",
    ],
    [
      "code",
      "Partitioned layout",
      `
s3://<bucket>/telemetry/positions/year=2026/month=11/day=05/part-0001.parquet
s3://<bucket>/telemetry/positions/year=2026/month=11/day=06/part-0001.parquet
s3://<bucket>/reports/fuel/year=2026/month=11/part-0001.parquet`,
    ],
    [
      "ul",
      [
        "Partition by what reports **filter** on most — almost always time. Partitioning by device id as well would create millions of tiny folders.",
        "Inside files, **sort by device id then time**, so min/max statistics let readers skip row groups for other devices.",
        "Avoid the **small-files problem**: thousands of 50 KB files are slow to list and open. Aim for files of roughly 100 MB–1 GB, and compact small ones.",
      ],
    ],

    ["h", "The export pipeline"],
    [
      "flow",
      ["Pick a time window (one day)", "Stream from MongoDB with a cursor", "Map to a fixed schema", "Write Parquet locally in batches", "Upload to S3 partition", "Validate counts, then mark done"],
    ],
    [
      "ul",
      [
        "**Stream, never load everything**: read with a cursor and a projection (only needed fields), sorted by an indexed field, and write in batches. Memory stays flat no matter how big the month is.",
        "**Fixed, explicit schema**: MongoDB documents drift (a field is a string in old data, a number in new). Normalise types at export, or the Parquet files become unreadable as one table.",
        "**Validate**: compare row counts (and simple sums) between source and output before marking a partition complete.",
        "Run it close to the data (same region) to avoid network cost and time, packaged as a Docker job so it runs the same way on a laptop and on the server.",
      ],
    ],

    ["h", "Idempotent, re-runnable jobs"],
    [
      "p",
      "Backfills fail halfway, data gets corrected, schemas change. Every job must be safe to run again:",
    ],
    [
      "ul",
      [
        "The unit of work is one **partition** (one day). Re-running a day **overwrites** that day’s files instead of appending duplicates.",
        "Write to a temporary path, then publish (rename or update the table metadata) only when the whole partition succeeded. Readers never see half a day.",
        "Keep a small state table: partition, status, row count, time. A rerun skips completed partitions unless forced.",
        "An orchestrator (Dagster) models each day as a **partitioned asset**, so failed days are visible and can be retried individually.",
      ],
    ],

    ["h", "Querying with DuckDB and DuckLake"],
    [
      "p",
      "DuckDB is an in-process analytical database — like SQLite, but columnar and vectorised. It reads Parquet directly from S3, pushes filters down into row groups, and runs aggregations over hundreds of millions of rows on one machine. For many fleet reports that removes the need for a separate warehouse cluster.",
    ],
    [
      "code",
      "A report query over Parquet",
      `
SELECT device_id,
       date_trunc('day', ts)                           AS day,
       sum(distance_m) / 1000.0                        AS km,
       sum(CASE WHEN ignition AND speed = 0 THEN interval_s END) / 60 AS idle_min
FROM read_parquet('s3://<bucket>/telemetry/positions/year=2026/month=11/*/*.parquet',
                  hive_partitioning = true)
WHERE device_id IN (SELECT device_id FROM fleet_devices WHERE fleet_id = 17)
GROUP BY ALL
ORDER BY device_id, day;`,
    ],
    [
      "p",
      "Plain folders of Parquet files have no transactions: two writers can collide and there is no clean way to update a day. **DuckLake** adds a table format on top — a catalog database stores table metadata, snapshots and file lists, while data stays as Parquet on S3. That gives atomic commits, schema evolution and time travel, with DuckDB as the engine.",
    ],

    ["h", "Serving reports"],
    [
      "ul",
      [
        "An analytics API runs parameterised queries (fleet, date range, metrics) — never raw SQL from the client.",
        "Pre-aggregate daily summaries per vehicle; most dashboards read the small daily table instead of raw points.",
        "Cache results for closed periods (last month does not change) and keep only ‘today’ live.",
      ],
    ],
    [
      "interview",
      [
        "**Q: Why not just add indexes and run reports on MongoDB?** Reports scan wide ranges and many fields; they compete with live traffic for cache and IO. Columnar files compress better, read only needed columns and run on separate compute.",
        "**Q: What is predicate pushdown?** The reader uses min/max statistics in Parquet row groups (and partition folders) to skip data that cannot match the filter.",
        "**Q: How do you make a backfill safe to re-run?** One partition per unit of work, overwrite rather than append, publish atomically, and track completed partitions.",
      ],
    ],
  ],
};

export default [netty, video, dataLake];
