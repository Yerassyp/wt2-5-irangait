# Event Ticketing — Ticket Price Calculator (Variant 5)

Zero-dependency Node.js web application for **Assignment 1 — Server-Side Programming Fundamentals with Node.js**.

- **Student:** Yerassyl Irangait
- **Student ID:** 251743
- **Course:** Web Technologies 2 (Back End) · WT (B) 1208
- **University:** Astana IT University
- **Domain Variant:** Variant 5 — Event Ticketing (Ticket Price Calculator)

---

## Features & Architecture

- **Pure Node.js Runtime:** Built exclusively with native ES modules (`node:http`, `node:fs/promises`, `node:path`, `node:url`, `node:crypto`, `node:test`, `node:assert/strict`) — zero third-party packages.
- **Centralized `Map` Router:** Exact `"METHOD /path"` dispatch supporting `200`, `204`, `400`, `404`, `405` (with `Allow` header), `413` (10 KB body limit guard), and `500` responses.
- **Strict Server-Side Validation:** Validates all inputs before numeric coercion and re-renders the HTML form with preserved raw inputs and field-level error messages on `HTTP 400`.
- **Persistent JSON Storage:** Asynchronously stores calculation records in `data/history.json` (capped at 100 entries) using a serialized promise write queue to prevent concurrent race conditions.
- **JSON & CSV APIs:** Supports programmatic queries (`GET /api/calculate`), history retrieval (`GET /api/history`), history clearing (`DELETE /api/history`), and spreadsheet export (`GET /api/history.csv`).

---

## Domain Pricing Rules (Variant 5)

1. **Buyer Category Discounts:**
   - `regular`: `0%`
   - `student`: `-20%`
   - `senior`: `-30%`
2. **Stackable Bonuses:**
   - **Early Bird:** `-15%` when `daysBeforeEvent >= 30`
   - **Group Order:** `-10%` when `quantity >= 10`
3. **Service Fee:**
   - `+5%` platform fee applied after all discounts are summed and subtracted from the base price.
4. **Result Classification Categories:**
   - `standard`: `0%` total discount
   - `discounted`: `10%–29%` total discount
   - `best-value`: `30%+` total discount

---

## Project Structure

```text
wt2-5-irangait/
├── data/
│   └── history.json        # Auto-generated persistent calculation history
├── lib/
│   ├── calculator.js       # Pure domain pricing & discount calculation engine
│   ├── http-utils.js       # URL query parser and HTTP response helpers
│   ├── storage.js          # Async JSON file persistence with write queue
│   ├── validate.js         # Strict input validation rules and limits
│   └── views.js            # HTML templates, XSS escaping, and error pages
├── public/
│   ├── index.html          # Main calculator page (GET /)
│   └── style.css           # Responsive stylesheet (360px mobile to desktop)
├── tests/
│   ├── calculator.test.js  # Unit tests for pricing, validation, and storage
│   └── server.test.js      # End-to-end HTTP integration tests
├── .env.example            # Environment configuration template
├── .gitignore
├── package.json
├── README.md
└── server.js               # HTTP server entry point
```

---

## Getting Started

### Prerequisites

- **Node.js** `v20+` (tested on OpenJS Node.js v22+)

### Run the Server

```bash
node server.js
```

By default, the server listens on `http://localhost:3000`. You can override the port using the `PORT` environment variable:

```powershell
$env:PORT=4000; node server.js
```

### Run Automated Tests

```bash
npm test
```

---

## HTTP Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Renders the main Ticket Price Calculator HTML form |
| `POST` | `/calculate` | Validates form data, saves record, and renders result + last 10 calculations |
| `GET` | `/about` | Renders student attribution and project specification page |
| `GET` | `/style.css` | Serves the application stylesheet (`text/css; charset=utf-8`) |
| `GET` | `/api/calculate` | Calculates ticket price from query parameters and returns JSON |
| `GET` | `/api/history` | Returns recent persisted calculations as JSON (`?limit=1..100`, default `20`) |
| `DELETE` | `/api/history` | Clears all persisted records (`204 No Content`) |
| `GET` | `/api/history.csv` | Downloads full calculation history as `history.csv` |

### Example `curl` Requests

```bash
# Calculate via JSON API
curl "http://localhost:3000/api/calculate?basePrice=5000&quantity=4&buyerType=student&daysBeforeEvent=30"

# Fetch last 5 history records
curl "http://localhost:3000/api/history?limit=5"

# Export history to CSV
curl -O -J "http://localhost:3000/api/history.csv"
```

## Screenshots

### 1. Ticket Price Calculator Form
![Calculator Form](screenshots/01-form.png)

### 2. Calculation Result Summary
![Calculation Result Summary](screenshots/02-result-summary.png)

### 3. Persisted History Table & Footer
![Calculation History Table](screenshots/03-result-history.png)

### 4. Server-Side Validation Error
![Validation Error 400](screenshots/04-validation-400.png)

### 5. JSON API Request in Postman
![Postman API Response](screenshots/05-postman-api.png)