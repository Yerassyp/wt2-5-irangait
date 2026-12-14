import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_HISTORY_PATH = path.resolve(__dirname, '..', 'data', 'history.json');

let operationQueue = Promise.resolve();

function enqueue(task) {
  const next = operationQueue.then(() => task());
  operationQueue = next.catch(() => {});
  return next;
}

function createStorageError(message, cause) {
  const err = new Error(message);
  err.code = 'STORAGE_ERROR';
  err.statusCode = 500;
  err.cause = cause;
  return err;
}

async function readRecordsFromDisk(filePath) {
  try {
    const rawContent = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(rawContent);
    if (!Array.isArray(parsed)) {
      throw new Error('History file root value must be a JSON array.');
    }
    return parsed;
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return [];
    }
    console.error('[Storage Error] Failed to read or parse history file:', err);
    throw createStorageError('Failed to read calculation history storage.', err);
  }
}

async function writeRecordsToDisk(filePath, records) {
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    const serialized = JSON.stringify(records, null, 2);
    await writeFile(filePath, serialized, 'utf8');
  } catch (err) {
    console.error('[Storage Error] Failed to write history file:', err);
    throw createStorageError('Failed to persist calculation history.', err);
  }
}

/**
 *
 * @param {{ input: object, result: object }} entry
 * @param {string} [filePath]
 */
export function appendCalculation({ input, result }, filePath = DEFAULT_HISTORY_PATH) {
  return enqueue(async () => {
    const records = await readRecordsFromDisk(filePath);
    const record = {
      id: randomUUID(),
      input,
      result,
      createdAt: new Date().toISOString(),
    };
    records.push(record);
    await writeRecordsToDisk(filePath, records);
    return record;
  });
}

/**
 *
 * @param {number} [limit=20]
 * @param {string} [filePath]
 */
export function getHistory(limit = 20, filePath = DEFAULT_HISTORY_PATH) {
  return enqueue(async () => {
    const records = await readRecordsFromDisk(filePath);
    return [...records].reverse().slice(0, limit);
  });
}

/**
 *
 * @param {string} [filePath]
 */
export function clearHistory(filePath = DEFAULT_HISTORY_PATH) {
  return enqueue(async () => {
    await writeRecordsToDisk(filePath, []);
  });
}