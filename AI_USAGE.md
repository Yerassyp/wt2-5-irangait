# AI Usage Disclosure

- **Student:** Yerassyl Irangait (ID: 251743)
- **Course / Assignment:** Web Technologies 2 (Back End) — Assignment 3 (Variant 5: Event Ticketing)
- **AI Tool:** Google Gemini

## Usage Summary
Google Gemini was used as a supporting development tool during this assignment for:
- reviewing and refining PostgreSQL schema design, parameterized queries, and transaction logic;
- troubleshooting PostgreSQL error-code handling and structuring external API integration helpers;
- drafting boilerplate for EJS views, integration tests, and documentation updates.

## Verification
All generated suggestions were reviewed, adapted to Variant 5, and tested locally against PostgreSQL 18.1 and live external APIs. During testing, I identified and resolved the PostgreSQL 18 `ON DELETE RESTRICT` SQLSTATE mismatch (`23001` vs `23503`), validated live date/holiday edge cases via `curl.exe`, and verified all automated checks (`npm test`: 9/9 passed, `npm run test:api`: 12/12 passed).
