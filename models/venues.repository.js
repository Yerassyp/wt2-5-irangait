import pool from '../db/pool.js';

function toIsoString(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapVenueRow(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    address: row.address,
    capacity: Number(row.capacity),
    createdAt: toIsoString(row.created_at),
  };
}

export async function findAll() {
  const { rows } = await pool.query(`
    SELECT id, name, city, address, capacity, created_at
    FROM venues
    ORDER BY lower(city) ASC, lower(name) ASC
  `);

  return rows.map(mapVenueRow);
}

export async function findById(id) {
  const { rows } = await pool.query(
    `
      SELECT id, name, city, address, capacity, created_at
      FROM venues
      WHERE id = $1
    `,
    [id],
  );

  return rows[0] ? mapVenueRow(rows[0]) : null;
}

export async function findOrCreateVenue(city, name, capacity) {
  const normalizedCity = String(city).trim();
  const normalizedName = String(name).trim();
  const normalizedCapacity = Number(capacity);

  const inserted = await pool.query(
    `
      INSERT INTO venues (name, city, capacity)
      VALUES ($1, $2, $3)
      ON CONFLICT (lower(btrim(city)), lower(btrim(name))) DO NOTHING
      RETURNING id, name, city, address, capacity, created_at
    `,
    [normalizedName, normalizedCity, normalizedCapacity],
  );

  if (inserted.rows[0]) {
    return mapVenueRow(inserted.rows[0]);
  }

  const existing = await pool.query(
    `
      SELECT id, name, city, address, capacity, created_at
      FROM venues
      WHERE lower(btrim(city)) = lower(btrim($1))
        AND lower(btrim(name)) = lower(btrim($2))
    `,
    [normalizedCity, normalizedName],
  );

  return existing.rows[0] ? mapVenueRow(existing.rows[0]) : null;
}
