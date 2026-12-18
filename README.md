# Event Ticketing Web Application (Assignment 2)

Express 5 + EJS MVC web application for **Variant 5 — Event Ticketing**, developed for **Web Technologies 2 (Back End)** at Astana IT University.

- **Student:** Yerassyl Irangait (`251743`)
- **Repository:** https://github.com/Yerassyp/wt2-5-irangait
- **Main resource:** `Event` (`events`)

## Getting Started

```bash
npm install
npm start       # runs node server.js
npm run dev     # runs node --watch server.js
npm test        # runs node --test (calculator + supertest API & validator tests)
```

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port used by `server.js` |

### Dependencies

- **Runtime (`dependencies`):** `express` (`^5.3.0`) and `ejs` (`^7.0.2`) only.
- **Development (`devDependencies`):** `supertest` (`^7.3.2`) is used solely in `tests/api.test.js` to test Express routes without binding a real network port.

## Project Structure

```text
app.js, server.js
routes/        pages.routes.js, events.routes.js, calculator.routes.js, api.routes.js
controllers/   events.controller.js, calculator.controller.js
services/      events.service.js        business rules, no req/res
models/        events.repository.js     atomic JSON persistence with fs/promises
middlewares/   logger.js, validate.js, load-item.js, not-found.js, error-handler.js
views/         partials/ (header, footer), home, about, error, calculator, events/ (list, show, form)
public/        style.css, js/app.js
lib/           calculator.js, validate.js (from A1, unchanged), errors.js
data/          events.json (10 seeded events)
tests/         calculator.test.js (9 A1 unit tests), api.test.js (12 Supertest & validator tests)
screenshots/   a1 screenshots + a2/ (9 screenshots for Assignment 2)
```

## Routes

### Server-Rendered Pages (EJS)

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Home page and overview | `200` | — |
| `GET` | `/events` | List events with search, filter, sort, and pagination (`?q=&category=&sort=&order=&page=&limit=`) | `200` | `400` |
| `GET` | `/events/new` | Create event form | `200` | — |
| `POST` | `/events` | Create event (PRG) | `303` → `/events/:id?msg=created` | `400`, `409` |
| `GET` | `/events/:id` | Event details (`?msg=created\|updated`) | `200` | `404` |
| `GET` | `/events/:id/edit` | Edit event form | `200` | `404` |
| `POST` | `/events/:id` | Update event (PRG) | `303` → `/events/:id?msg=updated` | `400`, `404`, `409` |
| `POST` | `/events/:id/delete` | Delete event (confirmed via `public/js/app.js`) | `303` → `/events?msg=deleted` | `404` |
| `GET` | `/calculator` | Assignment 1 ticket cost calculator | `200` | `400` |
| `GET` | `/about` | Student, variant, and architecture details | `200` | — |

### Read-Only JSON API

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/events` | JSON array of events (supports `q`, `category`, `sort`, `order`, optional `page`/`limit`) | `200` | `400` |
| `GET` | `/api/events/:id` | Single event JSON object | `200` | `404` |
| `GET` | `/api/calculate` | A1 ticket calculator JSON result | `200` | `400` |

## Business Rules (R8)

Enforced in `services/events.service.js`:

1. **Future Start Date (`400`):** `startsAt` must be strictly in the future.
2. **Unique Venue Slot (`409 Conflict`):** No two events may share the same `city`, `venue` (trimmed, case-insensitive), and `startsAt` timestamp. Updates exclude the event's own `id`.

## Architecture & Decisions

- `app.js` configures and exports the Express app without calling `listen()`, while `server.js` only imports `app` and binds `PORT`. This keeps automated Supertest runs fast and port-free.
- All user-controlled output in EJS uses `<%= %>` escaping; `<%- %>` is restricted exclusively to `include()` calls for partials.
- Persistence uses `models/events.repository.js` with `fs/promises`, a promise-based write queue, and atomic temporary-file renames against `data/events.json`, so replacing the data layer with PostgreSQL in Assignment 3 will not affect controllers or views.
- The original `lib/calculator.js`, `lib/validate.js`, and `tests/calculator.test.js` from Assignment 1 remain unchanged.

## Screenshots (`screenshots/a2/`)

### 1. Events List with Search, Filter, Sort, and Pagination
![Events list with filters and sorting](screenshots/a2/01a-list-filters-top.png)
![Events list pagination and footer](screenshots/a2/01b-list-pagination-bottom.png)

### 2. Create Form with Validation Errors (HTTP 400)
![Create form validation errors banner and top fields](screenshots/a2/02a-form-errors-top.png)
![Create form preserved values and numeric errors](screenshots/a2/02b-form-errors-bottom.png)

### 3. Event Details Page
![Event details top section](screenshots/a2/03a-details-top.png)
![Event details actions and footer](screenshots/a2/03b-details-bottom.png)

### 4. Custom 404 Not Found Page
![Custom HTML 404 page](screenshots/a2/04-not-found-404.png)

### 5. XSS Escaping Test (`<script>alert(1)</script>`)
![XSS test escaped title and flash banner](screenshots/a2/05a-xss-test-top.png)
![XSS test details and action buttons](screenshots/a2/05b-xss-test-bottom.png)