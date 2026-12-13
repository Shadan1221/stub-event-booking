import type { RequestHandler } from 'express';
import type { EventService } from '../../services/eventService.js';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  readonly list: RequestHandler = (_req, res) => {
    res.status(501).json({ error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } });
  };

  readonly create: RequestHandler = async (req, res) => {
    const created = await this.eventService.create(req.body);
    res.status(201).json(created);
  };
}
