// Small, light list of note topics. The home page teaser uses only this file,
// so the long articles are not loaded until someone opens /notes.
export const noteTabs = [
  {
    id: "java",
    label: "Java & Spring Boot",
    short: "Java",
    blurb: "JVM memory and GC, concurrency, Spring Boot internals and microservices that survive production.",
    topics: ["JVM & GC", "Concurrency", "Spring internals", "Resilience"],
  },
  {
    id: "data",
    label: "Kafka & Databases",
    short: "Data",
    blurb: "Kafka delivery guarantees, MongoDB modelling, PostgreSQL MVCC and Redis caching patterns.",
    topics: ["Kafka", "MongoDB", "PostgreSQL", "Redis"],
  },
  {
    id: "design",
    label: "System Design (my work)",
    short: "Design",
    blurb: "Design notes from systems I built: a multi-protocol TCP server, live vehicle video and a data lake.",
    topics: ["Netty", "Live video", "Data lake"],
  },
  {
    id: "cloud",
    label: "AWS, Docker & K8s",
    short: "Cloud",
    blurb: "AWS networking, Docker images for Java, Kubernetes for JVM services and observability.",
    topics: ["AWS", "Docker", "Kubernetes", "Observability"],
  },
];
