# Event Ticketing Web Application (Assignment 3)

Express 5 + EJS + PostgreSQL MVC web application for **Variant 5 — Event Ticketing**, developed for **Web Technologies 2 (Back End)** at Astana IT University.

- **Student:** Yerassyl Irangait (`251743`)
- **Repository:** https://github.com/Yerassyp/wt2-5-irangait
- **Main resources:** `venues` (parent), `events` (main), `tickets` (child)

## Getting Started

```bash
npm install
cp .env.example .env   # then set DATABASE_URL / credentials
npm run db:setup       # drops & recreates schema + loads seed data (10 venues, 10 events, 10 tickets)
npm start              # runs node --env-file=.env server.js
npm run dev            # runs node --env-file=.env --watch server.js
npm test               # runs A1 unit tests (tests/calculator.test.js)
npm run test:api       # runs A3 PostgreSQL + API integration tests (tests/api.test.js)
```

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port used by `server.js` |
| `DATABASE_URL` | — | PostgreSQL connection string used by `db/pool.js` |
| `EXTERNAL_API_TIMEOUT_MS` | `4000` | Timeout in milliseconds for external API requests |

### Dependencies

- **Runtime (`dependencies`):** `express` (`^5.3.0`), `ejs` (`^7.0.2`), `pg` (`^8.23.1`).
- **Development (`devDependencies`):** `supertest` (`^7.3.2`) used in `tests/api.test.js`.

## Project Structure

```text
app.js, server.js       Express app factory & HTTP server with graceful shutdown (SIGINT/SIGTERM)
db/                     pool.js, schema.sql, seed.sql
scripts/                db-setup.js (transactional schema + seed runner)
routes/                 pages.routes.js, events.routes.js, calculator.routes.js, api.routes.js
controllers/            events.controller.js, calculator.controller.js
services/               events.service.js (business rules + revenue report), external-api.client.js
models/                 venues.repository.js, events.repository.js, tickets.repository.js
middlewares/            logger.js, validate.js, load-item.js, not-found.js, error-handler.js
views/                  partials/, home, about, error, calculator, events/ (list, show, form, report)
public/                 style.css, js/app.js
lib/                    calculator.js, validate.js (from A1, unchanged), errors.js
tests/                  calculator.test.js (9 unit tests), api.test.js (12 integration tests)
screenshots/            A1 and A2 screenshots
```

## Database Schema (`db/schema.sql`)

Three normalized tables in PostgreSQL with explicit constraints and indexes:

- **`venues`**: `id` (UUID PK), `name`, `city`, `address`, `capacity`, `created_at`. Unique index on `(lower(btrim(city)), lower(btrim(name)))`.
- **`events`**: `id` (UUID PK), `venue_id` (FK → `venues.id ON DELETE RESTRICT`), `title`, `category`, `starts_at` (`timestamptz`), `price`, `capacity`, `tickets_sold`, `created_at`, `updated_at`. Unique constraint on `(venue_id, starts_at)` prevents double-booking a venue slot.
- **`tickets`**: `id` (UUID PK), `event_id` (FK → `events.id ON DELETE RESTRICT`), `buyer_email`, `seat`, `price_paid`, `created_at`. Unique constraint on `(event_id, seat)` prevents duplicate seat sales.

### PostgreSQL Error Mapping (`middlewares/error-handler.js`)

| PG Code | HTTP Status | Meaning |
| --- | --- | --- |
| `22P02` | `400 Bad Request` | Invalid UUID / input syntax |
| `23503` | `400 Bad Request` (on `INSERT`/`UPDATE`) / `409 Conflict` (on `DELETE`) | Foreign key violation (missing `venue_id` or referenced record) |
| `23001` | `409 Conflict` | `ON DELETE RESTRICT` violation (event has sold tickets) |
| `23505` | `409 Conflict` | Unique violation (duplicate venue slot or seat) |
| `23514` | `400 Bad Request` | `CHECK` constraint violation |

Raw PostgreSQL error messages and constraint details are logged only on the server and are never exposed in JSON responses.

## Routes

### Server-Rendered Pages (EJS)

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Home page and overview | `200` | — |
| `GET` | `/events` | List events with search, filter, sort, and pagination | `200` | `400` |
| `GET` | `/events/new` | Create event form | `200` | — |
| `POST` | `/events` | Create event (PRG) | `303` | `400`, `409` |
| `GET` | `/events/:id` | Event details, tickets list, buy-ticket form, weather & holiday context | `200` | `404` |
| `POST` | `/events/:id/tickets` | Purchase a ticket from the event page (transactional) | `303` | `400`, `404`, `409` |
| `GET` | `/events/:id/edit` | Edit event form | `200` | `404` |
| `POST` | `/events/:id` | Update event (PRG) | `303` | `400`, `404`, `409` |
| `POST` | `/events/:id/delete` | Delete event | `303` | `404`, `409` |
| `GET` | `/events/reports/revenue` | HTML revenue report with optional `from` / `to` date filter | `200` | `400` |
| `GET` | `/calculator` | Assignment 1 ticket cost calculator | `200` | `400` |
| `GET` | `/about` | Student, variant, and architecture details | `200` | — |

### JSON API

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/events` | Paginated events list (`q`, `category`, `sort`, `order`, `page`, `limit`) | `200` | `400` |
| `GET` | `/api/events/:id` | Single event with nested `tickets` array (single `JOIN` + `json_agg`) | `200` | `400`, `404` |
| `POST` | `/api/events` | Create event (`venueId` required); returns `Location` header | `201` | `400`, `409` |
| `PUT` | `/api/events/:id` | Update event | `200` | `400`, `404`, `409` |
| `DELETE` | `/api/events/:id` | Delete event without sold tickets | `204` | `400`, `404`, `409` |
| `GET` | `/api/events/:id/tickets` | List tickets for an event | `200` | `400`, `404` |
| `POST` | `/api/events/:id/tickets` | Purchase a ticket (atomic transaction with `FOR UPDATE` lock) | `201` | `400`, `404`, `409` |
| `GET` | `/api/events/:id/context` | Event details enriched with Open-Meteo weather & Nager.Date holiday | `200` | `400`, `404` |
| `GET` | `/api/reports/revenue` | `LEFT JOIN` revenue aggregates (`?from=YYYY-MM-DD&to=YYYY-MM-DD`) | `200` | `400` |
| `GET` | `/api/calculate` | A1 ticket calculator JSON result | `200` | `400` |

## External API Integrations (`services/external-api.client.js`)

Both integrations use Node's built-in `fetch` with `AbortController` timeouts (`504 GatewayTimeout` on timeout, `502 BadGateway` on upstream failure), in-memory TTL caching, and partial degradation via `Promise.allSettled`:

1. **Open-Meteo (Weather):**
   - Cached for **15 minutes**.
   - Hardcoded coordinates for `Astana`, `Almaty`, and `Shymkent`; falls back to Open-Meteo Geocoding for other cities.
   - Because Open-Meteo's forecast horizon is limited (~14 days ahead in `Asia/Almaty` local time), events within 0–14 days request a daily `forecast`, while events farther in the future (or in the past) request `current` city weather with an explicit explanatory `note`.
2. **Nager.Date (Public Holidays):**
   - Cached for **24 hours**.
   - Uses the city's resolved `countryCode` (defaults to `KZ` for seeded cities and if geocoding cannot determine a country).
   - Matches seeded 2027 holiday events such as **International Women's Day** (`2027-03-08`) and **Nauryz Meyramy** (`2027-03-21`).

## Testing

- **Unit tests (A1):** `npm test` — 9 tests covering ticket price calculation and input validation.
- **Integration tests (A3):** `npm run test:api` — 12 tests covering PostgreSQL CRUD, `Location` header, `22P02`/`23503`/`23505`/`23001` mapping, transactional ticket rollback, `LEFT JOIN` revenue report and date validation, `/api/events/:id/context`, and EJS page rendering.

## Known Limitations & Future Improvements

- `venues` does not currently store `latitude`, `longitude`, `country_code`, or an `is_outdoor` flag (coordinates for the 3 seeded cities live in `services/external-api.client.js`).
- Weather and holiday data are currently read-only context on the event page and do not affect ticket pricing rules.
- All `23505` unique constraint violations return a generic conflict message instead of constraint-specific wording.
