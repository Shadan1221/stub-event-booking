import type { RequestHandler } from 'express';
import type { EventService } from '../../services/eventService.js';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  readonly create: RequestHandler = (_req, res) => {
    res.status(501).json({
      error: {
        code: 'NOT_IMPLEMENTED',
        message: `Create event not implemented (${this.eventService.constructor.name})`,
      },
    });
  };
}
