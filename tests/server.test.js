import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const HISTORY_PATH = path.join(ROOT_DIR, 'data', 'history.json');

const TEST_PORT = 3456;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

let serverProcess = null;
let originalHistoryContent = null;
let hadOriginalHistory = false;

function waitForServerReady(proc, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for server.js to start.'));
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      if (chunk.toString('utf8').includes('Server listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited prematurely with code ${code}`));
    });
  });
}

describe('Event Ticketing HTTP Server (Integration)', () => {
  before(async () => {
    try {
      originalHistoryContent = await readFile(HISTORY_PATH, 'utf8');
      hadOriginalHistory = true;
    } catch {
      hadOriginalHistory = false;
    }

    serverProcess = spawn(process.execPath, ['server.js'], {
      cwd: ROOT_DIR,
      env: { ...process.env, PORT: String(TEST_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    await waitForServerReady(serverProcess);
  });

  after(async () => {
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill('SIGTERM');
    }

    if (hadOriginalHistory && originalHistoryContent !== null) {
      await mkdir(path.dirname(HISTORY_PATH), { recursive: true });
      await writeFile(HISTORY_PATH, originalHistoryContent, 'utf8');
    } else {
      await rm(HISTORY_PATH, { force: true });
    }
  });

  it('serves GET / with HTML form and required student footer', async () => {
    const res = await fetch(`${BASE_URL}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);

    const html = await res.text();
    assert.match(html, /<form action="\/calculate" method="POST">/);
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);
  });

  it('serves GET /style.css with text/css content type', async () => {
    const res = await fetch(`${BASE_URL}/style.css`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/css/i);

    const css = await res.text();
    assert.match(css, /--blue:\s*#3b82f6/);
  });

  it('serves GET /about with student metadata and footer', async () => {
    const res = await fetch(`${BASE_URL}/about`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);

    const html = await res.text();
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);
    assert.match(html, /Variant 5/);
  });

  it('clears history via DELETE /api/history (204)', async () => {
    const res = await fetch(`${BASE_URL}/api/history`, { method: 'DELETE' });
    assert.equal(res.status, 204);
  });

  it('processes valid POST /calculate form submission and persists record (200)', async () => {
    const body = new URLSearchParams({
      basePrice: '5000',
      quantity: '4',
      buyerType: 'student',
      daysBeforeEvent: '30',
    });

    const res = await fetch(`${BASE_URL}/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);

    const html = await res.text();
    assert.match(html, /13,650\.00 KZT/);
    assert.match(html, /Best Value Tier/);
    assert.match(html, /Last 10 Calculations/);
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);
  });

  it('returns HTTP 400 with preserved inputs on invalid POST /calculate', async () => {
    const body = new URLSearchParams({
      basePrice: '-5000',
      quantity: '1',
      buyerType: 'student',
      daysBeforeEvent: '1',
    });

    const res = await fetch(`${BASE_URL}/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    assert.equal(res.status, 400);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);

    const html = await res.text();
    assert.match(html, /Validation/i);
    assert.match(html, /value="-5000"/);
    assert.match(html, /Base price must be between 1 and 1000000/);
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);
  });

  it('rejects oversized POST /calculate payloads with HTTP 413', async () => {
    const hugePayload = `basePrice=${'9'.repeat(12 * 1024)}`;
    const res = await fetch(`${BASE_URL}/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: hugePayload,
    });

    assert.equal(res.status, 413);
  });

  it('calculates via GET /api/calculate JSON endpoint (200 & 400)', async () => {
    const validRes = await fetch(
      `${BASE_URL}/api/calculate?basePrice=2000&quantity=10&buyerType=regular&daysBeforeEvent=5`,
    );
    assert.equal(validRes.status, 200);
    assert.match(validRes.headers.get('content-type') || '', /application\/json/i);

    const payload = await validRes.json();
    assert.equal(payload.result.totalDiscountPercent, 10);
    assert.equal(payload.result.total, 18900);
    assert.equal(payload.result.category, 'discounted');

    const invalidRes = await fetch(`${BASE_URL}/api/calculate?basePrice=-10`);
    assert.equal(invalidRes.status, 400);
    const errPayload = await invalidRes.json();
    assert.equal(errPayload.error, 'ValidationError');
  });

  it('returns persisted records via GET /api/history and validates limit', async () => {
    const res = await fetch(`${BASE_URL}/api/history?limit=5`);
    assert.equal(res.status, 200);
    const records = await res.json();
    assert.equal(Array.isArray(records), true);
    assert.equal(records.length, 2);
    assert.equal(records[0].result.total, 18900);
    assert.equal(records[1].result.total, 13650);

    const badLimitRes = await fetch(`${BASE_URL}/api/history?limit=abc`);
    assert.equal(badLimitRes.status, 400);
  });

  it('exports calculation history as CSV via GET /api/history.csv', async () => {
    const res = await fetch(`${BASE_URL}/api/history.csv`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/csv/i);
    assert.match(res.headers.get('content-disposition') || '', /history\.csv/);

    const csv = await res.text();
    const lines = csv.trim().split(/\r?\n/);
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^id,createdAt,basePrice,quantity,buyerType/);
  });

  it('returns HTTP 404 for unknown HTML and API routes', async () => {
    const htmlRes = await fetch(`${BASE_URL}/unknown-page`);
    assert.equal(htmlRes.status, 404);
    const html = await htmlRes.text();
    assert.match(html, /404/);
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);

    const apiRes = await fetch(`${BASE_URL}/api/unknown`);
    assert.equal(apiRes.status, 404);
    const json = await apiRes.json();
    assert.equal(json.error, 'NotFound');
  });

  it('returns HTTP 405 with Allow header for unsupported HTTP methods', async () => {
    const htmlRes = await fetch(`${BASE_URL}/`, { method: 'DELETE' });
    assert.equal(htmlRes.status, 405);
    assert.match(htmlRes.headers.get('allow') || '', /GET/);
    const html = await htmlRes.text();
    assert.match(html, /Yerassyl Irangait/);
    assert.match(html, /251743/);

    const apiRes = await fetch(`${BASE_URL}/api/history`, { method: 'POST' });
    assert.equal(apiRes.status, 405);
    assert.match(apiRes.headers.get('allow') || '', /GET/);
    const json = await apiRes.json();
    assert.equal(json.error, 'MethodNotAllowed');
  });
});