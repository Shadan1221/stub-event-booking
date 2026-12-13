import type { Clock } from '../domain/clock.js';
import { AppError } from '../domain/errors.js';
import type { EventDto } from '../domain/event.js';
import type { EventRepository } from '../repositories/eventRepository.js';

export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: Clock,
  ) {}

  create(_input: unknown): Promise<EventDto> {
    const deps = `${this.eventRepository.constructor.name}:${this.clock.constructor.name}`;
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Create event not implemented (${deps})`),
    );
  }
}
