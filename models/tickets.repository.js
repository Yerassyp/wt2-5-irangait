import pool from '../db/pool.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';

function toIsoString(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapTicketRow(row) {
  return {
    id: row.id,
    eventId: row.event_id,
    buyerEmail: row.buyer_email,
    seat: row.seat,
    pricePaid: Number(row.price_paid),
    createdAt: toIsoString(row.created_at),
  };
}

export async function findByEventId(eventId) {
  const { rows } = await pool.query(
    `
      SELECT id, event_id, buyer_email, seat, price_paid, created_at
      FROM tickets
      WHERE event_id = $1
      ORDER BY created_at ASC, seat ASC
    `,
    [eventId],
  );

  return rows.map(mapTicketRow);
}

export async function createTicketTransaction({ eventId, buyerEmail, seat, pricePaid }) {
  const client = await pool.connect();
  let txActive = false;

  try {
    await client.query('BEGIN');
    txActive = true;

    // 1. Lock the parent event row to prevent concurrent overbooking
    const eventResult = await client.query(
      `
        SELECT id, capacity, tickets_sold, price
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [eventId],
    );

    if (eventResult.rows.length === 0) {
      throw new NotFoundError(`Event with id "${eventId}" was not found.`);
    }

    const eventRow = eventResult.rows[0];
    if (Number(eventRow.tickets_sold) >= Number(eventRow.capacity)) {
      throw new ConflictError('Event is sold out.', {
        seat: 'No available seats remain for this event.',
      });
    }

    const resolvedPricePaid =
      pricePaid !== undefined && pricePaid !== null
        ? Number(pricePaid)
        : Number(eventRow.price);

    // 2. Increment tickets_sold on events (table 1)
    await client.query(
      `
        UPDATE events
        SET tickets_sold = tickets_sold + 1, updated_at = now()
        WHERE id = $1
      `,
      [eventId],
    );

    // 3. Insert ticket into tickets (table 2; duplicate seat triggers PG 23505)
    const ticketResult = await client.query(
      `
        INSERT INTO tickets (event_id, buyer_email, seat, price_paid)
        VALUES ($1, $2, $3, $4)
        RETURNING id, event_id, buyer_email, seat, price_paid, created_at
      `,
      [eventId, buyerEmail, seat, resolvedPricePaid],
    );

    await client.query('COMMIT');
    txActive = false;

    return mapTicketRow(ticketResult.rows[0]);
  } catch (err) {
    if (txActive) {
      await client.query('ROLLBACK').catch(() => {});
    }
    throw err;
  } finally {
    client.release();
  }
}   
