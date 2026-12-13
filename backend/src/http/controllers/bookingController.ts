import type { RequestHandler } from 'express';
import type { BookingService } from '../../services/bookingService.js';
import { authenticatedUser } from '../middleware/authorize.js';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  readonly book: RequestHandler = async (req, res) => {
    const booking = await this.bookingService.book(
      authenticatedUser(req).id,
      req.params['id'],
      req.body,
    );
    res.status(201).json(booking);
  };

  readonly listMine: RequestHandler = async (req, res) => {
    const result = await this.bookingService.listMyBookings(authenticatedUser(req).id, req.query);
    res.status(200).json(result);
  };

  readonly cancel: RequestHandler = async (req, res) => {
    const cancelled = await this.bookingService.cancel(authenticatedUser(req).id, req.params['id']);
    res.status(200).json(cancelled);
  };
}
