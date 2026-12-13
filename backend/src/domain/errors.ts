export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string, details?: unknown) {
    super(409, code, message, details);
  }
}

export class EmailTakenError extends ConflictError {
  constructor(email: string) {
    super('EMAIL_TAKEN', `An account with email ${email} already exists`);
  }
}

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super(401, 'UNAUTHORIZED', 'A valid session is required');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(403, 'FORBIDDEN', message);
  }
}

export class EventCodeTakenError extends ConflictError {
  constructor(code: string) {
    super('EVENT_CODE_TAKEN', `An event with code ${code} already exists`);
  }
}

export class EventAlreadyStartedError extends ConflictError {
  constructor(message = 'Event has already started') {
    super('EVENT_ALREADY_STARTED', message);
  }
}

export class EventHasBookingsError extends ConflictError {
  constructor(id: string) {
    super('EVENT_HAS_BOOKINGS', `Event ${id} has confirmed bookings and cannot be deleted`);
  }
}

export class InsufficientSeatsError extends ConflictError {
  constructor(available: number, requested: number) {
    super(
      'INSUFFICIENT_SEATS',
      available === 0
        ? 'Event is sold out'
        : `Only ${String(available)} seat(s) left; cannot book ${String(requested)}`,
    );
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code = 'NOT_FOUND') {
    super(404, code, message);
  }
}

export class EventNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Event ${id} not found`, 'EVENT_NOT_FOUND');
  }
}

export class BookingNotFoundError extends NotFoundError {
  constructor(id: string) {
    super(`Booking ${id} not found`, 'BOOKING_NOT_FOUND');
  }
}

export class BookingAlreadyCancelledError extends ConflictError {
  constructor(id: string) {
    super('BOOKING_ALREADY_CANCELLED', `Booking ${id} is already cancelled`);
  }
}
