import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_PATH = path.resolve(__dirname, '..', 'data', 'events.json');

let writeQueue = Promise.resolve();

function getDataFilePath() {
  return process.env.EVENTS_DATA_PATH
    ? path.resolve(process.env.EVENTS_DATA_PATH)
    : DEFAULT_DATA_PATH;
}

function enqueueWrite(task) {
  const operation = writeQueue.then(task);
  writeQueue = operation.catch(() => {});
  return operation;
}

async function readEventsFile(filePath) {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Data file "${filePath}" must contain a JSON array.`);
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeEventsFile(filePath, events) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  const payload = `${JSON.stringify(events, null, 2)}\n`;

  try {
    await writeFile(tempPath, payload, 'utf8');
    await rename(tempPath, filePath);
  } catch (err) {
    await rm(tempPath, { force: true });
    throw err;
  }
}

export async function findAll() {
  const events = await readEventsFile(getDataFilePath());
  return events.map((event) => ({ ...event }));
}

export async function findById(id) {
  const events = await readEventsFile(getDataFilePath());
  const match = events.find((event) => event.id === id);
  return match ? { ...match } : null;
}

export function create(data) {
  return enqueueWrite(async () => {
    const filePath = getDataFilePath();
    const events = await readEventsFile(filePath);
    const now = new Date().toISOString();

    const newEvent = {
      ...data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    events.push(newEvent);
    await writeEventsFile(filePath, events);
    return { ...newEvent };
  });
}

export function update(id, patch) {
  return enqueueWrite(async () => {
    const filePath = getDataFilePath();
    const events = await readEventsFile(filePath);
    const index = events.findIndex((event) => event.id === id);

    if (index === -1) {
      return null;
    }

    const existing = events[index];
    const updatedEvent = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    events[index] = updatedEvent;
    await writeEventsFile(filePath, events);
    return { ...updatedEvent };
  });
}

export function remove(id) {
  return enqueueWrite(async () => {
    const filePath = getDataFilePath();
    const events = await readEventsFile(filePath);
    const index = events.findIndex((event) => event.id === id);

    if (index === -1) {
      return null;
    }

    const [deletedEvent] = events.splice(index, 1);
    await writeEventsFile(filePath, events);
    return { ...deletedEvent };
  });
}