import { Router } from 'express';
import { calculateApi } from '../controllers/calculator.controller.js';
import { listEventsApi, showEventApi } from '../controllers/events.controller.js';
import { loadItem } from '../middlewares/load-item.js';

const router = Router();

router.get('/events', listEventsApi);
router.get('/events/:id', loadItem, showEventApi);
router.get('/calculate', calculateApi);

export default router;