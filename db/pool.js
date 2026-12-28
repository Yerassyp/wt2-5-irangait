import pg from 'pg';

const { Pool } = pg;

if (!process.env.DATABASE_URL?.trim()) {
  throw new Error(
    'DATABASE_URL is not set. Create a .env file from .env.example and start with node --env-file=.env.',
  );
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err.code || '', err.message);
});

export default pool;
