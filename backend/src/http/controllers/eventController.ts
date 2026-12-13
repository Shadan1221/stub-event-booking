import type { RequestHandler } from 'express';
import type { EventService } from '../../services/eventService.js';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  readonly create: RequestHandler = async (req, res) => {
    const created = await this.eventService.create(req.body);
    res.status(201).json(created);
  };
}
