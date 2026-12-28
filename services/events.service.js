import pool from '../db/pool.js';
import * as eventsRepository from '../models/events.repository.js';
import * as ticketsRepository from '../models/tickets.repository.js';
import * as venuesRepository from '../models/venues.repository.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';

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

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Schema for A2 HTML forms (/events/new, /events/:id/edit) that send city and venue names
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

// Schema for JSON API (POST /api/events, PUT /api/events/:id) that references venueId directly
export const eventApiSchema = Object.freeze({
  venueId: Object.freeze({
    type: 'uuid',
    required: true,
    label: 'Venue ID',
  }),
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

export const ticketSchema = Object.freeze({
  buyerEmail: Object.freeze({
    type: 'email',
    required: true,
    max: 254,
    label: 'Buyer email',
  }),
  seat: Object.freeze({
    type: 'string',
    required: true,
    min: 1,
    max: 20,
    label: 'Seat',
  }),
  pricePaid: Object.freeze({
    type: 'number',
    required: false,
    min: 0,
    max: 10_000_000,
    label: 'Price paid',
  }),
});

function isBlank(raw) {
  return raw === undefined || raw === null || String(raw).trim() === '';
}

function toIsoString(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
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

function parseDateOnly(raw) {
  if (Array.isArray(raw) || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  const match = DATE_ONLY_RE.exec(trimmed);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { value: trimmed, date };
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

function normalizeStartsAt(startsAtInput) {
  const startsAtRaw =
    typeof startsAtInput === 'string' ? startsAtInput.trim() : startsAtInput;
  const startsAtMs = Date.parse(startsAtRaw);

  if (!Number.isFinite(startsAtMs)) {
    throw new ValidationError('Validation failed.', {
      startsAt: 'Start date and time must be a valid date.',
    });
  }

  return new Date(startsAtMs).toISOString();
}

function normalizeFormEventData(payload = {}) {
  return {
    title: String(payload.title).trim(),
    category: String(payload.category).trim().toLowerCase(),
    startsAt: normalizeStartsAt(payload.startsAt),
    city: String(payload.city).trim(),
    venue: String(payload.venue).trim(),
    price: Number(payload.price),
    capacity: Number(payload.capacity),
  };
}

function normalizeApiEventData(payload = {}) {
  return {
    venueId: String(payload.venueId).trim().toLowerCase(),
    title: String(payload.title).trim(),
    category: String(payload.category).trim().toLowerCase(),
    startsAt: normalizeStartsAt(payload.startsAt),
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

export async function listEvents(rawQuery = {}, { paginateByDefault = true } = {}) {
  const { q, category, sort, order, page, limit, shouldPaginate } = parseListQuery(
    rawQuery,
    paginateByDefault,
  );

  const { items, total: totalItems } = await eventsRepository.findList({
    q,
    category,
    sort,
    order,
    page: shouldPaginate ? page : null,
    limit: shouldPaginate ? limit : null,
  });

  if (!shouldPaginate) {
    return {
      items,
      total: totalItems,
      filters: { q, category, sort, order, page: null, limit: null },
      pagination: null,
    };
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const offset = (page - 1) * limit;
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

export async function getEventDetails(id) {
  const event = await eventsRepository.findByIdWithTickets(id);
  if (!event) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }
  return event;
}

export async function createEvent(payload) {
  const normalized = normalizeFormEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);

  const venue = await venuesRepository.findOrCreateVenue(
    normalized.city,
    normalized.venue,
    normalized.capacity,
  );

  return eventsRepository.create({
    venueId: venue.id,
    title: normalized.title,
    category: normalized.category,
    startsAt: normalized.startsAt,
    price: normalized.price,
    capacity: normalized.capacity,
  });
}

export async function createEventApi(payload) {
  const normalized = normalizeApiEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);
  return eventsRepository.create(normalized);
}

export async function updateEvent(id, payload) {
  const normalized = normalizeFormEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);

  const venue = await venuesRepository.findOrCreateVenue(
    normalized.city,
    normalized.venue,
    normalized.capacity,
  );

  const updated = await eventsRepository.update(id, {
    venueId: venue.id,
    title: normalized.title,
    category: normalized.category,
    startsAt: normalized.startsAt,
    price: normalized.price,
    capacity: normalized.capacity,
  });

  if (!updated) {
    throw new NotFoundError(`Event with id "${id}" was not found.`);
  }
  return updated;
}

export async function updateEventApi(id, payload) {
  const normalized = normalizeApiEventData(payload);
  assertStartsAtInFuture(normalized.startsAt);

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

export async function getEventTickets(eventId) {
  const event = await eventsRepository.findById(eventId);
  if (!event) {
    throw new NotFoundError(`Event with id "${eventId}" was not found.`);
  }
  return ticketsRepository.findByEventId(eventId);
}

export async function buyTicket(eventId, payload = {}) {
  return ticketsRepository.createTicketTransaction({
    eventId,
    buyerEmail: String(payload.buyerEmail).trim().toLowerCase(),
    seat: String(payload.seat).trim(),
    pricePaid:
      payload.pricePaid !== undefined && payload.pricePaid !== null
        ? Number(payload.pricePaid)
        : undefined,
  });
}

export async function getRevenueReport(rawQuery = {}) {
  const errors = {};
  let fromParsed = null;
  let toParsed = null;

  if (rawQuery.from !== undefined && !isBlank(rawQuery.from)) {
    fromParsed = parseDateOnly(rawQuery.from);
    if (!fromParsed) {
      errors.from = 'From date must be a valid YYYY-MM-DD date.';
    }
  } else if (Array.isArray(rawQuery.from)) {
    errors.from = 'From date must be a single YYYY-MM-DD date.';
  }

  if (rawQuery.to !== undefined && !isBlank(rawQuery.to)) {
    toParsed = parseDateOnly(rawQuery.to);
    if (!toParsed) {
      errors.to = 'To date must be a valid YYYY-MM-DD date.';
    }
  } else if (Array.isArray(rawQuery.to)) {
    errors.to = 'To date must be a single YYYY-MM-DD date.';
  }

  if (fromParsed && toParsed && fromParsed.value > toParsed.value) {
    errors.range = 'From date must not be after to date.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid report query parameters.', errors);
  }

  const conditions = [];
  const params = [];

  if (fromParsed) {
    params.push(fromParsed.date.toISOString());
    conditions.push(`e.starts_at >= $${params.length}`);
  }

  if (toParsed) {
    const nextDayUtc = new Date(toParsed.date.getTime());
    nextDayUtc.setUTCDate(nextDayUtc.getUTCDate() + 1);
    params.push(nextDayUtc.toISOString());
    conditions.push(`e.starts_at < $${params.length}`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await pool.query(
    `
      SELECT
        e.id AS "eventId",
        e.title,
        e.category,
        e.starts_at AS "startsAt",
        v.city,
        v.name AS venue,
        COUNT(t.id)::int AS "ticketsSold",
        COALESCE(SUM(t.price_paid), 0)::float8 AS revenue,
        COALESCE(AVG(t.price_paid), 0)::float8 AS "avgTicketPrice"
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      LEFT JOIN tickets t ON t.event_id = e.id
      ${whereSql}
      GROUP BY e.id, e.title, e.category, e.starts_at, v.city, v.name
      ORDER BY revenue DESC, e.starts_at ASC
    `,
    params,
  );

  return rows.map((row) => ({
    eventId: row.eventId,
    title: row.title,
    category: row.category,
    startsAt: toIsoString(row.startsAt),
    city: row.city,
    venue: row.venue,
    ticketsSold: Number(row.ticketsSold),
    revenue: Number(row.revenue),
    avgTicketPrice: Number(row.avgTicketPrice),
  }));
}
