# Portfolio Backend

Spring Boot REST API for the portfolio website, backed by MongoDB Atlas.

## Run

Set your MongoDB Atlas connection string:

```bash
set MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/portfolio_db?retryWrites=true&w=majority
```

Then run:

```bash
mvn spring-boot:run
```

The API is available at:

```text
GET http://localhost:8080/api/portfolio
```

Other endpoints: `POST /api/contact`, `GET /actuator/health`, and API docs at
`http://localhost:8080/swagger-ui.html`.

The app seeds default portfolio data when the MongoDB collection is empty.

## Tests

```bash
mvn test
```

- `PortfolioControllerTest`, `ContactControllerTest` — MockMvc: caching headers, ETag 304, validation errors, 429.
- `ContactServiceTest`, `RateLimiterTest`, `PortfolioDataSeederTest` — plain unit tests.
- `PortfolioRepositoryTest` — real MongoDB via Testcontainers; skipped automatically when Docker is not running.
