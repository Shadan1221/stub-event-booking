import { Router, type RequestHandler } from 'express';
import type { EventController } from '../controllers/eventController.js';
import { requireRole } from '../middleware/authorize.js';

export function createEventRouter(
  controller: EventController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);
  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireRole('ADMIN'), controller.create);
  router.put('/:id', requireRole('ADMIN'), controller.update);
  router.delete('/:id', requireRole('ADMIN'), controller.delete);

  return router;
}
