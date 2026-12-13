import type { RequestHandler } from 'express';
import type { EventService } from '../../services/eventService.js';
import { authenticatedUser } from '../middleware/authorize.js';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  readonly list: RequestHandler = async (req, res) => {
    const result = await this.eventService.listUpcoming(req.query);
    res.status(200).json(result);
  };

  readonly search: RequestHandler = async (req, res) => {
    const result = await this.eventService.search(req.query, authenticatedUser(req).role);
    res.status(200).json(result);
  };

  readonly create: RequestHandler = async (req, res) => {
    const created = await this.eventService.create(req.body);
    res.status(201).json(created);
  };

  readonly update: RequestHandler = async (req, res) => {
    const updated = await this.eventService.update(req.params['id'], req.body);
    res.status(200).json(updated);
  };

  readonly addSeats: RequestHandler = async (req, res) => {
    const updated = await this.eventService.addSeats(req.params['id'], req.body);
    res.status(200).json(updated);
  };

  readonly delete: RequestHandler = async (req, res) => {
    await this.eventService.delete(req.params['id']);
    res.status(204).send();
  };
}
