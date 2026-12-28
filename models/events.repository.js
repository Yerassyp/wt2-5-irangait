import pool from '../db/pool.js';

const SORT_COLUMNS = Object.freeze({
  startsAt: 'e.starts_at',
  price: 'e.price',
  capacity: 'e.capacity',
  title: 'e.title',
});

const SORT_ORDERS = Object.freeze({
  asc: 'ASC',
  desc: 'DESC',
});

function toIsoString(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapTicketJson(ticket) {
  return {
    id: ticket.id,
    eventId: ticket.eventId,
    buyerEmail: ticket.buyerEmail,
    seat: ticket.seat,
    pricePaid: Number(ticket.pricePaid),
    createdAt: toIsoString(ticket.createdAt),
  };
}

function mapEventRow(row) {
  return {
    id: row.id,
    venueId: row.venue_id,
    title: row.title,
    category: row.category,
    startsAt: toIsoString(row.starts_at),
    city: row.city,
    venue: row.venue,
    price: Number(row.price),
    capacity: Number(row.capacity),
    ticketsSold: Number(row.tickets_sold),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function buildWhereClause({ q = '', category = '' } = {}) {
  const conditions = [];
  const params = [];

  if (category) {
    params.push(category);
    conditions.push(`e.category = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const paramRef = `$${params.length}`;
    conditions.push(
      `(e.title ILIKE ${paramRef} OR v.city ILIKE ${paramRef} OR v.name ILIKE ${paramRef})`,
    );
  }

  return {
    whereSql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function findList({
  q = '',
  category = '',
  sort = 'startsAt',
  order = 'asc',
  page = null,
  limit = null,
} = {}) {
  const { whereSql, params } = buildWhereClause({ q, category });

  const sortColumn = Object.hasOwn(SORT_COLUMNS, sort)
    ? SORT_COLUMNS[sort]
    : SORT_COLUMNS.startsAt;
  const sortOrder = Object.hasOwn(SORT_ORDERS, order)
    ? SORT_ORDERS[order]
    : SORT_ORDERS.asc;

  const countResult = await pool.query(
    `
      SELECT COUNT(*)::int AS total
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      ${whereSql}
    `,
    params,
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params];
  let paginationSql = '';

  if (page !== null && limit !== null) {
    const offset = (page - 1) * limit;
    dataParams.push(limit, offset);
    paginationSql = `LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`;
  }

  const { rows } = await pool.query(
    `
      SELECT
        e.id,
        e.venue_id,
        e.title,
        e.category,
        e.starts_at,
        v.city,
        v.name AS venue,
        e.price,
        e.capacity,
        e.tickets_sold,
        e.created_at,
        e.updated_at
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      ${whereSql}
      ORDER BY ${sortColumn} ${sortOrder}, e.id ASC
      ${paginationSql}
    `,
    dataParams,
  );

  return {
    items: rows.map(mapEventRow),
    total,
  };
}

export async function findById(id) {
  const { rows } = await pool.query(
    `
      SELECT
        e.id,
        e.venue_id,
        e.title,
        e.category,
        e.starts_at,
        v.city,
        v.name AS venue,
        e.price,
        e.capacity,
        e.tickets_sold,
        e.created_at,
        e.updated_at
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      WHERE e.id = $1
    `,
    [id],
  );

  return rows[0] ? mapEventRow(rows[0]) : null;
}

export async function findByIdWithTickets(id) {
  const { rows } = await pool.query(
    `
      SELECT
        e.id,
        e.venue_id,
        e.title,
        e.category,
        e.starts_at,
        v.city,
        v.name AS venue,
        e.price,
        e.capacity,
        e.tickets_sold,
        e.created_at,
        e.updated_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', t.id,
              'eventId', t.event_id,
              'buyerEmail', t.buyer_email,
              'seat', t.seat,
              'pricePaid', t.price_paid,
              'createdAt', t.created_at
            )
            ORDER BY t.created_at ASC, t.seat ASC
          ) FILTER (WHERE t.id IS NOT NULL),
          '[]'::json
        ) AS tickets
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      LEFT JOIN tickets t ON t.event_id = e.id
      WHERE e.id = $1
      GROUP BY e.id, v.id
    `,
    [id],
  );

  if (!rows[0]) {
    return null;
  }

  return {
    ...mapEventRow(rows[0]),
    tickets: rows[0].tickets.map(mapTicketJson),
  };
}

export async function create({ venueId, title, category, startsAt, price, capacity }) {
  const { rows } = await pool.query(
    `
      WITH inserted AS (
        INSERT INTO events (venue_id, title, category, starts_at, price, capacity)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      )
      SELECT
        e.id,
        e.venue_id,
        e.title,
        e.category,
        e.starts_at,
        v.city,
        v.name AS venue,
        e.price,
        e.capacity,
        e.tickets_sold,
        e.created_at,
        e.updated_at
      FROM inserted e
      INNER JOIN venues v ON v.id = e.venue_id
    `,
    [venueId, title, category, startsAt, price, capacity],
  );

  return mapEventRow(rows[0]);
}

export async function update(id, { venueId, title, category, startsAt, price, capacity }) {
  const { rows } = await pool.query(
    `
      WITH updated AS (
        UPDATE events
        SET
          venue_id = $2,
          title = $3,
          category = $4,
          starts_at = $5,
          price = $6,
          capacity = $7,
          updated_at = now()
        WHERE id = $1
        RETURNING *
      )
      SELECT
        e.id,
        e.venue_id,
        e.title,
        e.category,
        e.starts_at,
        v.city,
        v.name AS venue,
        e.price,
        e.capacity,
        e.tickets_sold,
        e.created_at,
        e.updated_at
      FROM updated e
      INNER JOIN venues v ON v.id = e.venue_id
    `,
    [id, venueId, title, category, startsAt, price, capacity],
  );

  return rows[0] ? mapEventRow(rows[0]) : null;
}

export async function remove(id) {
  const { rows } = await pool.query(
    `
      DELETE FROM events
      WHERE id = $1
      RETURNING id
    `,
    [id],
  );

  return rows[0] || null;
}
