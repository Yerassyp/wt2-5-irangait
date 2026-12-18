import * as eventsRepository from '../models/events.repository.js';
import { ConflictError, NotFoundError, ValidationError } from '../lib/errors.js';

export const EVENT_CATEGORIES = Object.freeze([
  'concert',
  'conference',
  'theater',
  'sports',
  'workshop',
  'festival',
]);

export const ALLOWED_SORT_FIELDS = Object.freeze([
  'startsAt',
  'price',
  'capacity',
  'title',
]);

export const ALLOWED_ORDERS = Object.freeze(['asc', 'desc']);

export const DEFAULT_SORT = 'startsAt';
export const DEFAULT_ORDER = 'asc';
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 5;
export const MAX_LIMIT = 50;

export const eventSchema = Object.freeze({
  title: Object.freeze({
    type: 'string',
    required: true,
    min: 2,
    max: 120,
    label: 'Title',
  }),
  category: Object.freeze({
    type: 'enum',
    required: true,
    values: EVENT_CATEGORIES,
    label: 'Category',
  }),
  startsAt: Object.freeze({
    type: 'date',
    required: true,
    label: 'Start date and time',
  }),
  city: Object.freeze({
    type: 'string',
    required: true,
    min: 2,
    max: 80,
    label: 'City',
  }),
  venue: Object.freeze({
    type: 'string',
    required: true,
    min: 2,
    max: 120,
    label: 'Venue',
  }),
  price: Object.freeze({
    type: 'number',
    required: true,
    min: 0,
    max: 10_000_000,
    label: 'Price',
  }),
  capacity: Object.freeze({
    type: 'integer',
    required: true,
    min: 1,
    max: 100_000,
    label: 'Capacity',
  }),
});

function isBlank(raw) {
  return raw === undefined || raw === null || String(raw).trim() === '';
}

function parsePositiveInt(raw) {
  if (Array.isArray(raw)) {
    return null;
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) {
    return null;
  }
  const num = Number(str);
  return Number.isSafeInteger(num) && num >= 1 ? num : null;
}

function buildSlotKey(city, venue, startsAt) {
  const normalizedCity = String(city).trim().toLowerCase();
  const normalizedVenue = String(venue).trim().toLowerCase();
  const timestamp = Date.parse(startsAt);
  return `${normalizedCity}|${normalizedVenue}|${timestamp}`;
}

function parseListQuery(rawQuery = {}, paginateByDefault = true) {
  const errors = {};

  let q = '';
  if (rawQuery.q !== undefined) {
    if (Array.isArray(rawQuery.q) || typeof rawQuery.q !== 'string') {
      errors.q = 'Search query must be a single text value.';
    } else {
      q = rawQuery.q.trim();
    }
  }

  let category = '';
  if (rawQuery.category !== undefined) {
    if (Array.isArray(rawQuery.category) || typeof rawQuery.category !== 'string') {
      errors.category = 'Category filter must be a single value.';
    } else if (!isBlank(rawQuery.category)) {
      const normalized = rawQuery.category.trim().toLowerCase();
      if (!EVENT_CATEGORIES.includes(normalized)) {
        errors.category = `Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`;
      } else {
        category = normalized;
      }
    }
  }

  let sort = DEFAULT_SORT;
  if (rawQuery.sort !== undefined) {
    if (Array.isArray(rawQuery.sort) || typeof rawQuery.sort !== 'string') {
      errors.sort = 'Sort field must be a single value.';
    } else if (!isBlank(rawQuery.sort)) {
      const trimmed = rawQuery.sort.trim();
      if (!ALLOWED_SORT_FIELDS.includes(trimmed)) {
        errors.sort = `Sort must be one of: ${ALLOWED_SORT_FIELDS.join(', ')}.`;
      } else {
        sort = trimmed;
      }
    }
  }

  let order = DEFAULT_ORDER;
  if (rawQuery.order !== undefined) {
    if (Array.isArray(rawQuery.order) || typeof rawQuery.order !== 'string') {
      errors.order = 'Sort order must be a single value.';
    } else if (!isBlank(rawQuery.order)) {
      const normalized = rawQuery.order.trim().toLowerCase();
      if (!ALLOWED_ORDERS.includes(normalized)) {
        errors.order = `Order must be one of: ${ALLOWED_ORDERS.join(', ')}.`;
      } else {
        order = normalized;
      }
    }
  }

  const hasPage = rawQuery.page !== undefined && !isBlank(rawQuery.page);
  const hasLimit = rawQuery.limit !== undefined && !isBlank(rawQuery.limit);
  const shouldPaginate = paginateByDefault || hasPage || hasLimit;

  let page = DEFAULT_PAGE;
  if (hasPage) {
    const parsedPage = parsePositiveInt(rawQuery.page);
    if (parsedPage === null) {
      errors.page = 'Page must be a positive whole number.';
    } else {
      page = parsedPage;
    }
  } else if (Array.isArray(rawQuery.page)) {
    errors.page = 'Page must be a positive whole number.';
  }

  let limit = DEFAULT_LIMIT;
  if (hasLimit) {
    const parsedLimit = parsePositiveInt(rawQuery.limit);
    if (parsedLimit === null || parsedLimit > MAX_LIMIT) {
      errors.limit = `Limit must be a whole number between 1 and ${MAX_LIMIT}.`;
    } else {
      limit = parsedLimit;
    }
  } else if (Array.isArray(rawQuery.limit)) {
    errors.limit = `Limit must be a whole number between 1 and ${MAX_LIMIT}.`;
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid query parameters.', errors);
  }

  return { q, category, sort, order, page, limit, shouldPaginate };
}

function normalizeEventData(payload = {}) {
  const startsAtRaw = typeof payload.startsAt === 'string' ? payload.startsAt.trim() : payload.startsAt;
  const startsAtMs = Date.parse(startsAtRaw);

  if (!Number.isFinite(startsAtMs)) {
    throw new ValidationError('Validation failed.', {
      startsAt: 'Start date and time must be a valid date.',
    });
  }

  return {
    title: String(payload.title).trim(),
    category: String(payload.category).trim().toLowerCase(),
    startsAt: new Date(startsAtMs).toISOString(),
    city: String(payload.city).trim(),
    venue: String(payload.venue).trim(),
    price: Number(payload.price),
    capacity: Number(payload.capacity),
  };
}

function assertStartsAtInFuture(isoDate) {
  if (Date.parse(isoDate) <= Date.now()) {
    throw new ValidationError('Validation failed.', {
      startsAt: 'Start date and time must be in the future.',
    });
  }
}

async function assertUniqueSlot(candidate, excludeId = null) {
  const events = await eventsRepository.findAll();
  const targetKey = buildSlotKey(candidate.city, candidate.venue, candidate.startsAt);

  const conflict = events.find(
    (event) =>
      event.id !== excludeId &&
      buildSlotKey(event.city, event.venue, event.startsAt) === targetKey,
  );

  if (conflict) {
    throw new ConflictError(
      'An event is already scheduled at this city, venue, and start time.',
      {
        startsAt: `Slot conflict: "${conflict.title}" is already booked at ${conflict.venue} (${conflict.city}) at this time.`,
      },
    );
  }
}

export async function listEvents(rawQuery = {}, { paginateByDefault = true } = {}) {
  const { q, category, sort, order, page, limit, shouldPaginate } = parseListQuery(
    rawQuery,
    paginateByDefault,
  );

  const allEvents = await eventsRepository.findAll();
  const searchTerm = q.toLowerCase();

  const filtered = allEvents.filter((event) => {
    if (category && event.category !== category) {
      return false;
    }

    if (searchTerm) {
      const haystack = `${event.title} ${event.city} ${event.venue}`.toLowerCase();
      if (!haystack.includes(searchTerm)) {
        return false;
      }
    }

    return true;
  });

  const direction = order === 'desc' ? -1 : 1;
  filtered.sort((a, b) => {
    let comparison = 0;

    if (sort === 'startsAt') {
      comparison = Date.parse(a.startsAt) - Date.parse(b.startsAt);
    } else if (sort === 'price' || sort === 'capacity') {
      comparison = Number(a[sort]) - Number(b[sort]);
    } else {
      comparison = String(a.title).localeCompare(String(b.title), 'en', {
        sensitivity: 'base',
      });
    }

    if (comparison !== 0) {
      return comparison * direction;
    }

    return String(a.id).localeCompare(String(b.id));
  });

  const totalItems = filtered.length;

  if (!shouldPaginate) {
    return {
      items: filtered,
      total: totalItems,
      filters: { q, category, sort, order, page: null, limit: null },
      pagination: null,
    };
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const offset = (page - 1) * limit;
  const items = filtered.slice(offset, offset + limit);
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return {
    items,
    total: totalItems,
    filters: { q, category, sort, order, page, limit },
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasPrev,
      hasNext,
      prevPage: hasPrev ? Math.min(page - 1, totalPages) : null,
      nextPage: hasNext ? page + 1 : null,
      startItem: items.length === 0 ? 0 : offset + 1,
      endItem: offset + items.length,
    },
  };
}

export async function getEventById(id) {
  const event = await eventsRepository.findById(id);
  if (!event) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }
  return event;
}

export async function createEvent(payload) {
  const normalized = normalizeEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);
  await assertUniqueSlot(normalized);
  return eventsRepository.create(normalized);
}

export async function updateEvent(id, payload) {
  const existing = await eventsRepository.findById(id);
  if (!existing) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }

  const normalized = normalizeEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);
  await assertUniqueSlot(normalized, id);

  const updated = await eventsRepository.update(id, normalized);
  if (!updated) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }
  return updated;
}

export async function deleteEvent(id) {
  const deleted = await eventsRepository.remove(id);
  if (!deleted) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }
  return deleted;
}