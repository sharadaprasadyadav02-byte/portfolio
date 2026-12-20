# Portfolio Production Deployment Guide

This repository has two deployable services:

- `PortfolioBackend`: Spring Boot REST API
- `PortfolioFrontend`: React/Vite app served by Nginx

## 1. Backend Environment Variables

Set these in your cloud service:

```env
PORT=8080
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
CORS_ALLOWED_ORIGINS=https://your-frontend-domain.example.com
```

Optional (contact form email alerts — without these, messages are only saved in MongoDB in the
`contact_messages` collection):

```env
CONTACT_NOTIFY_TO=you@example.com
CONTACT_MAX_PER_HOUR=5
SPRING_MAIL_HOST=smtp.gmail.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=you@example.com
SPRING_MAIL_PASSWORD=<gmail-app-password>
API_DOCS_ENABLED=true          # false hides Swagger UI in production
```

Use your real frontend URL in `CORS_ALLOWED_ORIGINS`. For multiple URLs, use comma-separated values:

```env
CORS_ALLOWED_ORIGINS=https://your-frontend.example.com,https://www.your-frontend.example.com
```

Health check endpoints:

```text
GET /api/health
GET /actuator/health/liveness
GET /actuator/health/readiness
```

API docs: `GET /swagger-ui.html`

Portfolio endpoint:

```text
GET /api/portfolio
```

## 2. Frontend Environment Variable

Before building frontend, set:

```env
VITE_API_BASE_URL=https://your-backend-domain.example.com/api
VITE_SITE_URL=https://your-frontend-domain.example.com
```

`VITE_SITE_URL` makes LinkedIn/WhatsApp share previews show your photo, and writes `sitemap.xml`
and `robots.txt` into the build. With Docker, pass both as `--build-arg`.

## 3. Docker Build Commands

Backend:

```bash
cd PortfolioBackend
docker build -t portfolio-backend .
docker run -p 8080:8080 --env-file .env portfolio-backend
```

Frontend:

```bash
cd PortfolioFrontend
docker build -t portfolio-frontend .
docker run -p 5173:80 portfolio-frontend
```

## 4. Recommended Cloud Deployment Order

1. Create MongoDB Atlas database.
2. Deploy backend first.
3. Open backend health URL:

```text
https://your-backend-domain.example.com/api/health
```

4. Set frontend `VITE_API_BASE_URL` to backend `/api` URL.
5. Deploy frontend.
6. Update backend `CORS_ALLOWED_ORIGINS` with final frontend URL.
7. Restart backend.

## 5. MongoDB Editable Data

The portfolio page reads content from the `portfolio_profiles` collection.
You can edit:

- `profile`
- `metrics`
- `skillGroups`
- `projects`
- `journey`
- `contact`
- `workExperiences`

When adding company details for the summary section, add objects under:

```js
workExperiences: [
  {
    companyName: "Company Name",
    location: "City, State",
    role: "Your Role",
    joinedFrom: "Month Year",
    workedTill: "Month Year"
  }
]
```

## 6. Production Notes

- Keep MongoDB credentials only in cloud environment variables.
- Do not hardcode production backend URL in source files.
- Use HTTPS frontend and backend URLs.
- Keep `CORS_ALLOWED_ORIGINS` restricted to your real frontend domain.
- If your cloud provider assigns `PORT`, the backend automatically uses it.

## 7. Portfolio Content Updates

- Seeded content lives in `PortfolioBackend/.../config/PortfolioDataSeeder.java`.
- When you change that content, increase `CONTENT_VERSION`. On the next start the backend updates the
  existing MongoDB document (profile, metrics, skills, projects, journey, work experiences).
  The `contact` block is replaced only when the stored version is older than `CONTACT_VERSION`
  (version 5 removed the home address, second phone and second email from the public data).
- Highlights can be written as `"Title: detail"` to show a bold title on the "Why hire me" cards.

## 8. Resume Download Button

Put your resume at `PortfolioFrontend/public/resume.pdf`. The "Download Resume" buttons appear
automatically when this file exists, and stay hidden when it does not.
