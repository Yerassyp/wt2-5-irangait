import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  editEventPage,
  listEventsPage,
  newEventPage,
  setCreateFormContext,
  setEditFormContext,
  showEventPage,
  updateEvent,
} from '../controllers/events.controller.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';
import { eventSchema } from '../services/events.service.js';

const router = Router();

router.get('/', listEventsPage);
router.get('/new', newEventPage);
router.post('/', setCreateFormContext, validate(eventSchema), createEvent);
router.get('/:id', loadItem, showEventPage);
router.get('/:id/edit', loadItem, editEventPage);
router.post('/:id', loadItem, setEditFormContext, validate(eventSchema), updateEvent);
router.post('/:id/delete', loadItem, deleteEvent);

export default router;