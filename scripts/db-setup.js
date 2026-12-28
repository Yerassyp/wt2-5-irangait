import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../db/pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function runSqlFile(client, relativePath) {
  const fullPath = path.join(ROOT_DIR, ...relativePath.split('/'));
  const sql = await readFile(fullPath, 'utf8');
  await client.query(sql);
  console.log(`Executed ${relativePath}`);
}

async function main() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await runSqlFile(client, 'db/schema.sql');
    await runSqlFile(client, 'db/seed.sql');
    await client.query('COMMIT');

    const { rows } = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM venues) AS venues,
        (SELECT COUNT(*)::int FROM events) AS events,
        (SELECT COUNT(*)::int FROM tickets) AS tickets
    `);
    console.log('Database setup complete:', rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database setup failed:', err.code || '', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
