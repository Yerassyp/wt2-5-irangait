import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../app.js';
import { validateInput } from '../middlewares/validate.js';
import { eventSchema } from '../services/events.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEED_EVENTS_PATH = path.resolve(__dirname, '..', 'data', 'events.json');
const AUTHOR_EVENT_ID = 'b2e5d8c3-4a6f-4b92-8d43-2e1c7f5a6b02';

let tempDataPath = '';
let previousEnvPath;

describe('Express 5 API and Middleware (Supertest)', () => {
  before(async () => {
    previousEnvPath = process.env.EVENTS_DATA_PATH;
    tempDataPath = path.join(os.tmpdir(), `wt2-a2-api-test-${Date.now()}.json`);
    await copyFile(SEED_EVENTS_PATH, tempDataPath);
    process.env.EVENTS_DATA_PATH = tempDataPath;
  });

  after(async () => {
    if (previousEnvPath === undefined) {
      delete process.env.EVENTS_DATA_PATH;
    } else {
      process.env.EVENTS_DATA_PATH = previousEnvPath;
    }

    if (tempDataPath) {
      await rm(tempDataPath, { force: true });
    }
  });

  it('1. GET /api/events returns 200 and full seed JSON array', async () => {
    const res = await request(app).get('/api/events');

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'] || '', /application\/json/i);
    assert.equal(Array.isArray(res.body), true);
    assert.equal(res.body.length, 10);
    assert.ok(res.body.some((item) => item.title.includes('Yerassyl Irangait (251743)')));
  });

  it('2. GET /api/events filters by category, searches by q, and sorts descending', async () => {
    const concertsRes = await request(app)
      .get('/api/events')
      .query({ category: 'concert', sort: 'price', order: 'desc' });

    assert.equal(concertsRes.status, 200);
    assert.equal(concertsRes.body.length, 2);
    assert.equal(concertsRes.body[0].price, 18000);
    assert.equal(concertsRes.body[1].price, 12000);

    const searchRes = await request(app).get('/api/events').query({ q: 'yerassyl' });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.length, 1);
    assert.equal(searchRes.body[0].id, AUTHOR_EVENT_ID);
  });

  it('3. GET /api/events rejects invalid sort, order, category, and limit with 400 JSON', async () => {
    const badSortRes = await request(app).get('/api/events').query({ sort: 'bad' });
    assert.equal(badSortRes.status, 400);
    assert.equal(badSortRes.body.error, 'ValidationError');
    assert.ok(badSortRes.body.errors.sort);

    const multiBadRes = await request(app)
      .get('/api/events')
      .query({ order: 'sideways', category: 'opera', limit: '51' });
    assert.equal(multiBadRes.status, 400);
    assert.equal(multiBadRes.body.error, 'ValidationError');
    assert.ok(multiBadRes.body.errors.order);
    assert.ok(multiBadRes.body.errors.category);
    assert.ok(multiBadRes.body.errors.limit);
  });

  it('4. GET /api/events/:id returns 200 JSON for an existing event', async () => {
    const res = await request(app).get(`/api/events/${AUTHOR_EVENT_ID}`);

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'] || '', /application\/json/i);
    assert.equal(res.body.id, AUTHOR_EVENT_ID);
    assert.equal(res.body.category, 'conference');
    assert.equal(res.body.price, 0);
  });

  it('5. GET /api/events/:id returns 404 JSON for an unknown id', async () => {
    const res = await request(app).get('/api/events/unknown-id');

    assert.equal(res.status, 404);
    assert.match(res.headers['content-type'] || '', /application\/json/i);
    assert.equal(res.body.error, 'NotFound');
    assert.match(res.body.message, /unknown-id/);
  });

  it('6. GET /api/calculate returns 200 JSON with best-value pricing result', async () => {
    const res = await request(app).get('/api/calculate').query({
      basePrice: '2000',
      quantity: '12',
      buyerType: 'senior',
      daysBeforeEvent: '45',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.totalDiscountPercent, 55);
    assert.equal(res.body.total, 11340);
    assert.equal(res.body.category, 'best-value');
  });

  it('7. GET /api/calculate returns 400 JSON on invalid inputs', async () => {
    const res = await request(app).get('/api/calculate').query({ basePrice: '-10' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(res.body.errors.basePrice);
    assert.ok(res.body.errors.quantity);
    assert.ok(res.body.errors.buyerType);
    assert.ok(res.body.errors.daysBeforeEvent);
  });

  it('8. GET /api/unknown returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');

    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'NotFound');
  });

  it('9. POST /events enforces unique slot rule with 409 Conflict', async () => {
    const res = await request(app)
      .post('/events')
      .type('form')
      .send({
        title: 'Duplicate Gala',
        category: 'concert',
        startsAt: '2027-02-14T14:00:00.000Z',
        city: '  astana ',
        venue: 'ASTANA OPERA',
        price: '12000',
        capacity: '1250',
      });

    assert.equal(res.status, 409);
    assert.match(res.text, /Slot conflict/i);
    assert.match(res.text, /Duplicate Gala/);
  });

  it('10. POST /events redirects 303, escapes XSS payload in EJS, and serves /js/app.js', async () => {
    const jsRes = await request(app).get('/js/app.js');
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.text, /window\.confirm/);

    const xssTitle = '<script>alert(1)</script>';
    const createRes = await request(app)
      .post('/events')
      .type('form')
      .send({
        title: xssTitle,
        category: 'workshop',
        startsAt: '2027-11-20T15:00',
        city: 'Astana',
        venue: 'AITU Test Room',
        price: '1000',
        capacity: '50',
      });

    assert.equal(createRes.status, 303);
    assert.match(createRes.headers.location || '', /^\/events\/.+\?msg=created$/);

    const detailRes = await request(app).get(createRes.headers.location);
    assert.equal(detailRes.status, 200);
    assert.match(detailRes.text, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.equal(detailRes.text.includes(xssTitle), false);

    const createdId = createRes.headers.location.split('/')[2].split('?')[0];
    const deleteRes = await request(app).post(`/events/${createdId}/delete`);
    assert.equal(deleteRes.status, 303);
    assert.equal(deleteRes.headers.location, '/events?msg=deleted');
  });
});

describe('validateInput(raw, eventSchema)', () => {
  it('11. rejects blank fields, invalid calendar dates, and decimal capacity', () => {
    const blank = validateInput(
      {
        title: '   ',
        category: '',
        startsAt: '',
        city: '',
        venue: '',
        price: '',
        capacity: '',
      },
      eventSchema,
    );

    assert.equal(blank.ok, false);
    assert.equal(Object.keys(blank.errors).length, 7);

    const invalid = validateInput(
      {
        title: 'OK',
        category: 'opera',
        startsAt: '2027-02-30T10:00',
        city: 'Astana',
        venue: 'Hall',
        price: '-1',
        capacity: '1.5',
      },
      eventSchema,
    );

    assert.equal(invalid.ok, false);
    assert.ok(invalid.errors.category);
    assert.ok(invalid.errors.startsAt);
    assert.ok(invalid.errors.price);
    assert.ok(invalid.errors.capacity);
  });

  it('12. accepts valid boundaries and normalizes enum casing without stripping HTML chars', () => {
    const valid = validateInput(
      {
        title: '<script>alert(1)</script>',
        category: 'CONCERT',
        startsAt: '2027-09-10T15:00',
        city: 'Astana',
        venue: 'Astana Opera',
        price: '0',
        capacity: '250',
      },
      eventSchema,
    );

    assert.equal(valid.ok, true);
    assert.deepEqual(valid.errors, {});
    assert.equal(valid.values.title, '<script>alert(1)</script>');
    assert.equal(valid.values.category, 'concert');
    assert.equal(valid.values.price, 0);
    assert.equal(valid.values.capacity, 250);
  });
});