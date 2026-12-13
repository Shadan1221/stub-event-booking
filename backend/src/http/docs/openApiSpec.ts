export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Stub Event Ticket Booking API',
    version: '0.1.0',
    description:
      'RESTful API for Stub — editorial gig guide, atomic ticket reservations, and backstage administration.',
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: {},
            },
            required: ['code', 'message'],
          },
        },
        required: ['error'],
      },
      EventDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          code: { type: 'string' },
          name: { type: 'string' },
          venue: { type: 'string' },
          category: { type: 'string', enum: ['concert', 'conference', 'sports', 'theatre'] },
          startsAt: { type: 'string', format: 'date-time' },
          ticketPricePaise: { type: 'integer', minimum: 0 },
          seatsAvailable: { type: 'integer', minimum: 0 },
          started: { type: 'boolean' },
          soldOut: { type: 'boolean' },
          bookable: { type: 'boolean' },
          bookableReason: { type: 'string', nullable: true },
        },
      },
      BookingDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          eventId: { type: 'string', format: 'uuid' },
          tickets: { type: 'integer', minimum: 1 },
          unitPricePaise: { type: 'integer', minimum: 0 },
          totalPricePaise: { type: 'integer', minimum: 0 },
          status: { type: 'string', enum: ['confirmed', 'cancelled'] },
          bookedAt: { type: 'string', format: 'date-time' },
          cancelledAt: { type: 'string', format: 'date-time', nullable: true },
          cancellable: { type: 'boolean' },
          cancellableReason: { type: 'string', nullable: true },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        summary: 'Service & database health probe',
        responses: { '200': { description: 'Healthy' }, '503': { description: 'Degraded' } },
      },
    },
    '/api/auth/register': {
      post: {
        summary: 'Register a new attendee account (role forced to USER)',
        responses: {
          '201': { description: 'Registered' },
          '400': { description: 'Validation failed' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Authenticate and receive bearer JWT',
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid email or password' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Current user' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/events': {
      get: {
        summary: 'List upcoming non-deleted events',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Paginated upcoming events' } },
      },
      post: {
        summary: 'Create a new event (ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Created' },
          '403': { description: 'Admin role required' },
          '409': { description: 'Event code already taken' },
        },
      },
    },
    '/api/events/search': {
      get: {
        summary: 'Search events by name, venue, category, date range, price range',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Matching paginated events' },
          '403': { description: 'includePast requires ADMIN' },
        },
      },
    },
    '/api/events/{id}': {
      put: {
        summary: 'Update event metadata or price before start (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Updated' },
          '404': { description: 'Not found' },
          '409': { description: 'Code taken or already started' },
        },
      },
      delete: {
        summary: 'Soft-delete event with no confirmed bookings (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '204': { description: 'Deleted' },
          '409': { description: 'Event has confirmed bookings' },
        },
      },
    },
    '/api/events/{id}/book': {
      post: {
        summary: 'Atomically reserve seats for an upcoming event',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Booking confirmed' },
          '409': { description: 'Sold out or already started' },
        },
      },
    },
    '/api/events/{id}/add-seats': {
      post: {
        summary: 'Atomically add seats to an active upcoming event (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Seats added' } },
      },
    },
    '/api/bookings/me': {
      get: {
        summary: 'List current user bookings newest first',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Paginated bookings with embedded event summaries' } },
      },
    },
    '/api/bookings/{id}/cancel': {
      post: {
        summary: 'Cancel own confirmed booking before event start and restore seats',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Cancelled' },
          '403': { description: 'Owner only' },
          '409': { description: 'Already cancelled or event started' },
        },
      },
    },
  },
} as const;
