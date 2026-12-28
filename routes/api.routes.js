import { Router } from 'express';
import { calculateApi } from '../controllers/calculator.controller.js';
import {
  createEventApi,
  createTicketApi,
  deleteEventApi,
  listEventTicketsApi,
  listEventsApi,
  revenueReportApi,
  showEventApi,
  updateEventApi,
  eventContextApi
} from '../controllers/events.controller.js';
import { validate } from '../middlewares/validate.js';
import { eventApiSchema, ticketSchema } from '../services/events.service.js';

const router = Router();

router.get('/events/:id/context', eventContextApi);
router.get('/events', listEventsApi);
router.get('/events/:id', showEventApi);
router.post('/events', validate(eventApiSchema), createEventApi);
router.put('/events/:id', validate(eventApiSchema), updateEventApi);
router.delete('/events/:id', deleteEventApi);

router.get('/events/:id/tickets', listEventTicketsApi);
router.post('/events/:id/tickets', validate(ticketSchema), createTicketApi);

router.get('/reports/revenue', revenueReportApi);
router.get('/calculate', calculateApi);

export default router;
