# Sharada Prasad Yadav — Portfolio

Personal portfolio of a Java Backend Developer: a **React (Vite)** frontend and a **Spring Boot + MongoDB** API.

![CI](../../actions/workflows/ci.yml/badge.svg)

## What is inside

| Part | Tech | Highlights |
| --- | --- | --- |
| `PortfolioFrontend` | React 18, Vite, lucide-react, Nginx | Light / dark / orange themes, animated isometric system map, `/notes` page with 15 deep-dive engineering articles (code-split), contact form, share-preview meta + sitemap |
| `PortfolioBackend` | Java 17, Spring Boot 3.3, MongoDB | Content API with ETag + Cache-Control, contact API with validation, honeypot, per-sender rate limit and optional email alerts, RFC 7807 errors, Actuator probes, OpenAPI / Swagger UI, JUnit + MockMvc + Testcontainers tests |

```
Browser ──► Nginx (React build) ──► Spring Boot API ──► MongoDB Atlas
                                         │
                                         └─► SMTP (optional email alert for contact messages)
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/portfolio` | Full portfolio content (cached 5 min, ETag → `304 Not Modified`) |
| POST | `/api/contact` | Contact form message → `202 Accepted`; `400` with field errors; `429` with `Retry-After` |
| GET | `/api/health` | Simple health JSON |
| GET | `/actuator/health/liveness`, `/actuator/health/readiness` | Probes for containers / Kubernetes |
| GET | `/swagger-ui.html`, `/v3/api-docs` | Interactive API docs |

## Run locally

Backend (needs a MongoDB; local `mongodb://localhost:27017/portfolio_db` is the default):

```bash
cd PortfolioBackend
mvn spring-boot:run
```

Frontend:

```bash
cd PortfolioFrontend
npm install
npm run dev          # http://localhost:5173  and  http://localhost:5173/notes
```

Tests:

```bash
cd PortfolioBackend
mvn test             # the MongoDB Testcontainers test runs only when Docker is running
```

## Design decisions

- **Content in MongoDB, seeded from code.** `PortfolioDataSeeder` writes the content with a `CONTENT_VERSION`; bumping it upgrades the stored document on the next start, so content changes are reviewed in code like any other change.
- **Privacy by default.** The API serves only what should be public: one phone, one email, the city. Contact-form senders are rate limited by a SHA-256 hash of their IP; the raw IP is never stored.
- **Cheap repeat visits.** The portfolio JSON changes only on deploy, so it is sent with `Cache-Control: max-age=300` and an ETag.
- **Notes are code-split.** The long `/notes` articles load only when that page is opened, so the home page stays small.
- **Email is optional.** Messages are always stored; an SMTP alert is sent in the background only when SMTP is configured, and a mail failure never fails the request.

See [DEPLOYMENT.md](DEPLOYMENT.md) for environment variables and deployment steps.
