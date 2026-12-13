import { sql } from 'drizzle-orm';
import { check, index, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['USER', 'ADMIN']);
export const eventCategoryEnum = pgEnum('event_category', [
  'concert',
  'conference',
  'sports',
  'theatre',
]);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('USER'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    venue: text('venue').notNull(),
    category: eventCategoryEnum('category').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    ticketPricePaise: integer('ticket_price_paise').notNull(),
    seatsAvailable: integer('seats_available').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('events_ticket_price_non_negative', sql`${table.ticketPricePaise} >= 0`),
    check('events_seats_available_non_negative', sql`${table.seatsAvailable} >= 0`),
    index('events_starts_at_idx').on(table.startsAt),
    index('events_category_starts_at_idx').on(table.category, table.startsAt),
    index('events_ticket_price_idx').on(table.ticketPricePaise),
  ],
);
