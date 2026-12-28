import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../app.js';
import pool from '../db/pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const OPERA_VENUE_ID = '11111111-1111-4111-8111-111111111101';
const GALA_EVENT_ID = 'a1f4c9d2-3b7e-4a81-9c52-1f0d8e4b7a01';
const BALLET_EVENT_ID = 'c3d6e7b4-5f8a-4c03-9e34-3d2b6a4c5c03';
const MISSING_UUID = '00000000-0000-0000-0000-000000000000';

async function resetDatabase() {
  const schemaSql = await readFile(path.join(ROOT_DIR, 'db', 'schema.sql'), 'utf8');
  const seedSql = await readFile(path.join(ROOT_DIR, 'db', 'seed.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(seedSql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

describe('Assignment 3 API integration tests', () => {
  before(async () => {
    await resetDatabase();
  });

  after(async () => {
    await pool.end();
  });

  it('GET /api/events supports filtering, sorting, and pagination', async () => {
    const res = await request(app)
      .get('/api/events?category=concert&sort=price&order=desc&page=1&limit=2')
      .expect(200);

    assert.equal(res.body.meta.total, 2);
    assert.equal(res.body.meta.page, 1);
    assert.equal(res.body.meta.limit, 2);
    assert.equal(res.body.data.length, 2);
    assert.ok(res.body.data[0].price >= res.body.data[1].price);
  });

  it('GET /api/events/:id returns event with tickets array', async () => {
    const res = await request(app)
      .get(`/api/events/${GALA_EVENT_ID}`)
      .expect(200);

    assert.equal(res.body.id, GALA_EVENT_ID);
    assert.equal(res.body.tickets.length, 3);
    assert.equal(res.body.ticketsSold, 3);
  });

  it('GET /api/events/not-a-uuid returns 400 (PG 22P02)', async () => {
    const res = await request(app).get('/api/events/not-a-uuid').expect(400);
    assert.equal(res.body.error, 'ValidationError');
  });

  it('GET /api/events/:missing returns 404', async () => {
    const res = await request(app).get(`/api/events/${MISSING_UUID}`).expect(404);
    assert.equal(res.body.error, 'NotFound');
  });

  it('POST -> PUT -> DELETE lifecycle returns 201 + Location, 200, 204', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .send({
        venueId: OPERA_VENUE_ID,
        title: 'Integration Test Event',
        category: 'workshop',
        startsAt: '2028-09-01T10:00:00.000Z',
        price: 2500,
        capacity: 30,
      })
      .expect(201);

    assert.ok(createRes.headers.location);
    assert.equal(createRes.headers.location, `/api/events/${createRes.body.id}`);

    const updateRes = await request(app)
      .put(`/api/events/${createRes.body.id}`)
      .send({
        venueId: OPERA_VENUE_ID,
        title: 'Integration Test Event Updated',
        category: 'workshop',
        startsAt: '2028-09-01T10:00:00.000Z',
        price: 3500,
        capacity: 40,
      })
      .expect(200);

    assert.equal(updateRes.body.price, 3500);
    assert.equal(updateRes.body.capacity, 40);

    await request(app).delete(`/api/events/${createRes.body.id}`).expect(204);
  });

  it('POST /api/events rejects unknown venueId with 400 (PG 23503)', async () => {
    await request(app)
      .post('/api/events')
      .send({
        venueId: MISSING_UUID,
        title: 'Unknown Venue Event',
        category: 'workshop',
        startsAt: '2028-10-01T10:00:00.000Z',
        price: 1000,
        capacity: 10,
      })
      .expect(400);
  });

  it('POST /api/events rejects duplicate venue/time slot with 409 (PG 23505)', async () => {
    await request(app)
      .post('/api/events')
      .send({
        venueId: OPERA_VENUE_ID,
        title: 'Duplicate Gala Slot',
        category: 'concert',
        startsAt: '2027-02-14T14:00:00.000Z',
        price: 12000,
        capacity: 100,
      })
      .expect(409);
  });

  it('DELETE /api/events/:id with sold tickets returns 409 (PG 23001)', async () => {
    await request(app).delete(`/api/events/${GALA_EVENT_ID}`).expect(409);
  });

  it('POST /api/events/:id/tickets rolls back on duplicate seat', async () => {
    await request(app)
      .post(`/api/events/${GALA_EVENT_ID}/tickets`)
      .send({
        buyerEmail: 'dup@example.com',
        seat: 'A-12',
        pricePaid: 12000,
      })
      .expect(409);

    const check = await request(app).get(`/api/events/${GALA_EVENT_ID}`).expect(200);
    assert.equal(check.body.ticketsSold, 3);
    assert.equal(check.body.tickets.length, 3);
  });

  it('GET /api/reports/revenue returns LEFT JOIN aggregates and validates dates', async () => {
    const allRes = await request(app).get('/api/reports/revenue').expect(200);
    assert.equal(allRes.body.length, 10);

    const gala = allRes.body.find((r) => r.eventId === GALA_EVENT_ID);
    assert.equal(gala.ticketsSold, 3);
    assert.equal(gala.revenue, 31800);
    assert.equal(gala.avgTicketPrice, 10600);
    assert.equal(allRes.body.filter((r) => r.ticketsSold === 0).length, 4);

    const rangeRes = await request(app)
      .get('/api/reports/revenue?from=2027-02-01&to=2027-03-31')
      .expect(200);
    assert.equal(rangeRes.body.length, 4);

    await request(app)
      .get('/api/reports/revenue?from=2027-05-01&to=2027-04-01')
      .expect(400);

    await request(app)
      .get('/api/reports/revenue?from=2027-02-30')
      .expect(400);
  });

  it('GET /api/events/:id/context returns event, weather, and holiday', async () => {
    const res = await request(app)
      .get(`/api/events/${BALLET_EVENT_ID}/context`)
      .expect(200);

    assert.equal(res.body.event.id, BALLET_EVENT_ID);
    assert.ok(res.body.weather);
    assert.ok(res.body.holiday);
  });

  it('GET /events/:id and /events/reports/revenue render 200 HTML', async () => {
    await request(app).get(`/events/${BALLET_EVENT_ID}`).expect(200);
    await request(app).get('/events/reports/revenue').expect(200);
  });
});
