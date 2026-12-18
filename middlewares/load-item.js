import { getEventById } from '../services/events.service.js';

export async function loadItem(req, res, next) {
  const item = await getEventById(req.params.id);
  req.item = item;
  res.locals.item = item;
  next();
}