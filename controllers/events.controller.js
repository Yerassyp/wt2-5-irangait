import { getEventExternalContext } from '../services/external-api.client.js';
import {
  ALLOWED_ORDERS,
  ALLOWED_SORT_FIELDS,
  EVENT_CATEGORIES,
  buyTicket,
  createEvent as createEventRecord,
  createEventApi as createEventApiRecord,
  deleteEvent as deleteEventRecord,
  getEventDetails,
  getEventTickets,
  getRevenueReport,
  listEvents,
  updateEvent as updateEventRecord,
  updateEventApi as updateEventApiRecord,
} from '../services/events.service.js';

const FLASH_MESSAGES = Object.freeze({
  list: Object.freeze({
    deleted: 'Event deleted successfully.',
  }),
  show: Object.freeze({
    created: 'Event created successfully.',
    updated: 'Event updated successfully.',
  }),
});

export function toDateTimeLocal(isoString) {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatEventDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return String(isoString || '');
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatEventPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return String(value ?? '');
  }
  if (num === 0) {
    return 'Free (0 KZT)';
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num)} KZT`;
}

function buildListPageUrl(filters, targetPage) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category) params.set('category', filters.category);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.order) params.set('order', filters.order);
  if (filters.limit) params.set('limit', String(filters.limit));
  params.set('page', String(targetPage));
  return `/events?${params.toString()}`;
}

export function setCreateFormContext(req, res, next) {
  res.locals.formContext = {
    mode: 'create',
    action: '/events',
    itemId: null,
  };
  next();
}

export function setEditFormContext(req, res, next) {
  res.locals.formContext = {
    mode: 'edit',
    action: `/events/${req.item.id}`,
    itemId: req.item.id,
  };
  next();
}

export async function listEventsPage(req, res) {
  const result = await listEvents(req.query, { paginateByDefault: true });
  const msgKey = typeof req.query.msg === 'string' ? req.query.msg : '';
  const flashMessage = FLASH_MESSAGES.list[msgKey] || '';

  const pagination = result.pagination
    ? {
        ...result.pagination,
        prevUrl: result.pagination.hasPrev
          ? buildListPageUrl(result.filters, result.pagination.prevPage)
          : null,
        nextUrl: result.pagination.hasNext
          ? buildListPageUrl(result.filters, result.pagination.nextPage)
          : null,
      }
    : null;

  return res.status(200).render('events/list', {
    pageTitle: 'Events',
    activeNav: 'events',
    events: result.items,
    total: result.total,
    filters: result.filters,
    pagination,
    categories: EVENT_CATEGORIES,
    sortFields: ALLOWED_SORT_FIELDS,
    orders: ALLOWED_ORDERS,
    flashMessage,
    formatEventDate,
    formatEventPrice,
  });
}

export async function listEventsApi(req, res) {
  const result = await listEvents(req.query, { paginateByDefault: true });

  return res.status(200).json({
    data: result.items,
    meta: {
      page: result.pagination.page,
      limit: result.pagination.limit,
      total: result.total,
    },
  });
}

export function newEventPage(req, res) {
  return res.status(200).render('events/form', {
    pageTitle: 'Create Event',
    activeNav: 'new-event',
    mode: 'create',
    formAction: '/events',
    itemId: null,
    values: {},
    errors: {},
    formMessage: '',
    categories: EVENT_CATEGORIES,
  });
}

export async function createEvent(req, res) {
  const created = await createEventRecord(req.validated);
  return res.redirect(303, `/events/${created.id}?msg=created`);
}

export async function createEventApi(req, res) {
  const created = await createEventApiRecord(req.validated);
  return res.status(201).location(`/api/events/${created.id}`).json(created);
}

export function showEventPage(req, res) {
  const msgKey = typeof req.query.msg === 'string' ? req.query.msg : '';
  const flashMessage = FLASH_MESSAGES.show[msgKey] || '';

  return res.status(200).render('events/show', {
    pageTitle: req.item.title,
    activeNav: 'events',
    event: req.item,
    flashMessage,
    formatEventDate,
    formatEventPrice,
  });
}

export async function showEventApi(req, res) {
  const event = await getEventDetails(req.params.id);
  return res.status(200).json(event);
}

export function editEventPage(req, res) {
  const item = req.item;
  return res.status(200).render('events/form', {
    pageTitle: 'Edit Event',
    activeNav: 'events',
    mode: 'edit',
    formAction: `/events/${item.id}`,
    itemId: item.id,
    values: {
      title: item.title,
      category: item.category,
      startsAt: toDateTimeLocal(item.startsAt),
      city: item.city,
      venue: item.venue,
      price: String(item.price),
      capacity: String(item.capacity),
    },
    errors: {},
    formMessage: '',
    categories: EVENT_CATEGORIES,
  });
}

export async function updateEvent(req, res) {
  const updated = await updateEventRecord(req.item.id, req.validated);
  return res.redirect(303, `/events/${updated.id}?msg=updated`);
}

export async function updateEventApi(req, res) {
  const updated = await updateEventApiRecord(req.params.id, req.validated);
  return res.status(200).json(updated);
}

export async function deleteEvent(req, res) {
  await deleteEventRecord(req.item.id);
  return res.redirect(303, '/events?msg=deleted');
}

export async function deleteEventApi(req, res) {
  await deleteEventRecord(req.params.id);
  return res.status(204).end();
}

export async function listEventTicketsApi(req, res) {
  const tickets = await getEventTickets(req.params.id);
  return res.status(200).json(tickets);
}

export async function createTicketApi(req, res) {
  const created = await buyTicket(req.params.id, req.validated);
  return res.status(201).json(created);
}

export async function revenueReportApi(req, res) {
  const rows = await getRevenueReport(req.query);
  return res.status(200).json(rows);
}

export async function eventContextApi(req, res) {
  const event = await getEventDetails(req.params.id);
  const external = await getEventExternalContext(event);
  return res.status(200).json({
    event,
    weather: external.weather,
    holiday: external.holiday,
  });
}

export async function showEventPageWithContext(req, res) {
  const event = await getEventDetails(req.params.id);
  const external = await getEventExternalContext(event);
  const msgKey = typeof req.query.msg === 'string' ? req.query.msg : '';
  const flashMessages = {
    created: 'Event created successfully.',
    updated: 'Event updated successfully.',
    'ticket-purchased': 'Ticket purchased successfully.',
  };

  return res.status(200).render('events/show', {
    pageTitle: event.title,
    activeNav: 'events',
    event,
    tickets: event.tickets || [],
    weather: external.weather,
    holiday: external.holiday,
    flashMessage: flashMessages[msgKey] || '',
    ticketErrors: {},
    ticketValues: {},
    formatEventDate,
    formatEventPrice,
  });
}

export async function purchaseTicketFromPage(req, res, next) {
  try {
    await buyTicket(req.params.id, req.validated);
    return res.redirect(303, `/events/${req.params.id}?msg=ticket-purchased`);
  } catch (err) {
    if (err?.code === 'ConflictError' || err?.code === '23505') {
      const event = await getEventDetails(req.params.id);
      const external = await getEventExternalContext(event);
      return res.status(409).render('events/show', {
        pageTitle: event.title,
        activeNav: 'events',
        event,
        tickets: event.tickets || [],
        weather: external.weather,
        holiday: external.holiday,
        flashMessage: '',
        ticketErrors: err.errors && Object.keys(err.errors).length > 0
          ? err.errors
          : { seat: 'This seat is already taken for this event.' },
        ticketValues: req.body || {},
        formatEventDate,
        formatEventPrice,
      });
    }
    return next(err);
  }
}

export async function revenueReportPage(req, res) {
  const rows = await getRevenueReport(req.query);
  const totalTickets = rows.reduce((sum, r) => sum + r.ticketsSold, 0);
  const totalRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);

  return res.status(200).render('events/report', {
    pageTitle: 'Revenue Report',
    activeNav: 'report',
    rows,
    totalTickets,
    totalRevenue,
    filters: {
      from: typeof req.query.from === 'string' ? req.query.from : '',
      to: typeof req.query.to === 'string' ? req.query.to : '',
    },
    formatEventDate,
    formatEventPrice,
  });
}
