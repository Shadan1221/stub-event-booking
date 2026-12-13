import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/bookingController.js';
import type { EventController } from '../controllers/eventController.js';
import { requireRole } from '../middleware/authorize.js';

export function createEventRouter(
  controller: EventController,
  authenticate: RequestHandler,
  bookingController?: BookingController,
): Router {
  const router = Router();

  router.use(authenticate);
  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireRole('ADMIN'), controller.create);
  router.put('/:id', requireRole('ADMIN'), controller.update);
  router.post('/:id/add-seats', requireRole('ADMIN'), controller.addSeats);
  router.delete('/:id', requireRole('ADMIN'), controller.delete);
  if (bookingController) {
    router.post('/:id/book', bookingController.book);
  }

  return router;
}
