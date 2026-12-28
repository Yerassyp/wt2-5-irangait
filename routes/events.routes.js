import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  editEventPage,
  listEventsPage,
  newEventPage,
  setCreateFormContext,
  setEditFormContext,
  showEventPageWithContext,
  updateEvent,
  purchaseTicketFromPage,
  revenueReportPage,
} from '../controllers/events.controller.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';
import { eventSchema, ticketSchema } from '../services/events.service.js';

const router = Router();
router.post('/:id/tickets', validate(ticketSchema), purchaseTicketFromPage);
router.get('/reports/revenue', revenueReportPage);
router.get('/', listEventsPage);
router.get('/new', newEventPage);
router.post('/', setCreateFormContext, validate(eventSchema), createEvent);
router.get('/:id', showEventPageWithContext);
router.get('/:id/edit', loadItem, editEventPage);
router.post('/:id', loadItem, setEditFormContext, validate(eventSchema), updateEvent);
router.post('/:id/delete', loadItem, deleteEvent);

export default router;
