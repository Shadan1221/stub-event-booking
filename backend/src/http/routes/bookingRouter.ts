import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/bookingController.js';

export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);
  router.get('/me', controller.listMine);

  return router;
}
