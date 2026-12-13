import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { parseEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { createDrizzleDb } from './drizzle.js';
import { createDbPool } from './pool.js';
import { bookings, events, users } from './schema.js';
import { Argon2PasswordHasher } from '../services/argon2PasswordHasher.js';

function daysFromNow(days: number, hourUtc = 13): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 30, 0, 0);
  return date;
}

const seedEvents = [
  {
    code: 'STUB-101',
    name: 'Midnight Raga & Modular Synths',
    venue: 'AntiSOCIAL Lower Parel, Mumbai',
    category: 'concert' as const,
    startsAt: daysFromNow(3, 14),
    ticketPricePaise: 120000,
    seatsAvailable: 42,
  },
  {
    code: 'STUB-102',
    name: 'The Seagull — Unabridged Studio Staging',
    venue: 'Prithvi Theatre, Juhu',
    category: 'theatre' as const,
    startsAt: daysFromNow(5, 13),
    ticketPricePaise: 75000,
    seatsAvailable: 14,
  },
  {
    code: 'STUB-103',
    name: 'TypeScript & Distributed Systems Colloquium',
    venue: 'NIMHANS Convention Centre, Bengaluru',
    category: 'conference' as const,
    startsAt: daysFromNow(7, 4),
    ticketPricePaise: 249900,
    seatsAvailable: 85,
  },
  {
    code: 'STUB-104',
    name: 'Pro Kabaddi Derby: Mumbai vs Pune',
    venue: 'NSCI Dome, Worli',
    category: 'sports' as const,
    startsAt: daysFromNow(9, 14),
    ticketPricePaise: 95000,
    seatsAvailable: 0,
  },
  {
    code: 'STUB-105',
    name: 'Paper & Brass: Late Night Jazz Quartet',
    venue: 'The Piano Man, Eldeco',
    category: 'concert' as const,
    startsAt: daysFromNow(11, 15),
    ticketPricePaise: 149900,
    seatsAvailable: 18,
  },
  {
    code: 'STUB-106',
    name: 'Design Systems Without Gloss',
    venue: 'Bic Auditorium, Indiranagar',
    category: 'conference' as const,
    startsAt: daysFromNow(13, 5),
    ticketPricePaise: 180000,
    seatsAvailable: 60,
  },
  {
    code: 'STUB-107',
    name: 'Monsoon Derby 10K Night Run',
    venue: 'Cubbon Park Gate, Bengaluru',
    category: 'sports' as const,
    startsAt: daysFromNow(15, 1),
    ticketPricePaise: 65000,
    seatsAvailable: 120,
  },
  {
    code: 'STUB-108',
    name: 'Tughlaq — Courtyard Revival',
    venue: 'Ranga Shankara, JP Nagar',
    category: 'theatre' as const,
    startsAt: daysFromNow(18, 13),
    ticketPricePaise: 50000,
    seatsAvailable: 9,
  },
  {
    code: 'STUB-109',
    name: 'Analog Tape Loops & Ambient Cello',
    venue: 'G5A Warehouse, Mahalaxmi',
    category: 'concert' as const,
    startsAt: daysFromNow(20, 14),
    ticketPricePaise: 110000,
    seatsAvailable: 26,
  },
  {
    code: 'STUB-110',
    name: 'Postgres Internals Workshop',
    venue: 'T-Hub Phase 2, Hyderabad',
    category: 'conference' as const,
    startsAt: daysFromNow(22, 4),
    ticketPricePaise: 320000,
    seatsAvailable: 35,
  },
  {
    code: 'STUB-111',
    name: 'National Table Tennis Challenger Finals',
    venue: 'Thyagaraj Sports Complex, Delhi',
    category: 'sports' as const,
    startsAt: daysFromNow(24, 11),
    ticketPricePaise: 45000,
    seatsAvailable: 75,
  },
  {
    code: 'STUB-112',
    name: 'Letters from Old Bombay (Solo Play)',
    venue: 'Experimental Theatre, NCPA',
    category: 'theatre' as const,
    startsAt: daysFromNow(26, 13),
    ticketPricePaise: 85000,
    seatsAvailable: 22,
  },
  {
    code: 'STUB-113',
    name: 'Indie Folk & Cassette Swap',
    venue: 'Fandom at Gillys, Koramangala',
    category: 'concert' as const,
    startsAt: daysFromNow(29, 14),
    ticketPricePaise: 89900,
    seatsAvailable: 48,
  },
  {
    code: 'STUB-114',
    name: 'Civic Tech & Open Data Summit',
    venue: 'India Habitat Centre, New Delhi',
    category: 'conference' as const,
    startsAt: daysFromNow(32, 4),
    ticketPricePaise: 125000,
    seatsAvailable: 90,
  },
  {
    code: 'STUB-115',
    name: 'Floodlit Five-a-Side Cup',
    venue: 'Cooperage Ground, Colaba',
    category: 'sports' as const,
    startsAt: daysFromNow(35, 14),
    ticketPricePaise: 55000,
    seatsAvailable: 30,
  },
  {
    code: 'STUB-116',
    name: 'Waiting for Godot — Midnight Edition',
    venue: 'Jagriti Theatre, Whitefield',
    category: 'theatre' as const,
    startsAt: daysFromNow(38, 14),
    ticketPricePaise: 70000,
    seatsAvailable: 16,
  },
  {
    code: 'STUB-117',
    name: 'Carnatic Percussion & Bass Duo',
    venue: 'Music Academy Mini Hall, Chennai',
    category: 'concert' as const,
    startsAt: daysFromNow(41, 13),
    ticketPricePaise: 99900,
    seatsAvailable: 54,
  },
  {
    code: 'STUB-118',
    name: 'Craftsmanship in Software Craft Conf',
    venue: 'Sheraton Grand, Pune',
    category: 'conference' as const,
    startsAt: daysFromNow(44, 4),
    ticketPricePaise: 299900,
    seatsAvailable: 110,
  },
  {
    code: 'STUB-119',
    name: 'State Badminton Open Semifinals',
    venue: 'Kanteerava Indoor Stadium, Bengaluru',
    category: 'sports' as const,
    startsAt: daysFromNow(47, 10),
    ticketPricePaise: 40000,
    seatsAvailable: 64,
  },
  {
    code: 'STUB-120',
    name: 'The Glass Menagerie',
    venue: 'Kamani Auditorium, Mandi House',
    category: 'theatre' as const,
    startsAt: daysFromNow(50, 13),
    ticketPricePaise: 60000,
    seatsAvailable: 32,
  },
  {
    code: 'STUB-PAST',
    name: 'Opening Night Brass Revue (Archived)',
    venue: 'Royal Opera House, Mumbai',
    category: 'concert' as const,
    startsAt: daysFromNow(-4, 14),
    ticketPricePaise: 150000,
    seatsAvailable: 12,
  },
];

async function main(): Promise<void> {
  const env = parseEnv(process.env);
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createDbPool(env.DATABASE_URL);
  const db = createDrizzleDb(pool);
  const hasher = new Argon2PasswordHasher();

  try {
    const adminName = process.env['ADMIN_NAME'] ?? 'Stub Backstage Admin';
    const adminEmail = (process.env['ADMIN_EMAIL'] ?? 'admin@stub.local').trim().toLowerCase();
    const adminPassword = process.env['ADMIN_PASSWORD'] ?? 'ChangeMe123!';
    const adminHash = await hasher.hash(adminPassword);

    await db
      .insert(users)
      .values({
        name: adminName,
        email: adminEmail,
        passwordHash: adminHash,
        role: 'ADMIN',
      })
      .onConflictDoNothing({ target: users.email });

    const demoEmail = 'user@stub.local';
    const demoHash = await hasher.hash('StubAttendee123!');
    await db
      .insert(users)
      .values({
        name: 'Aarav Mehta',
        email: demoEmail,
        passwordHash: demoHash,
        role: 'USER',
      })
      .onConflictDoNothing({ target: users.email });

    await db.insert(events).values(seedEvents).onConflictDoNothing({ target: events.code });

    const [demoUser] = await db.select().from(users).where(eq(users.email, demoEmail)).limit(1);
    const [firstEvent] = await db.select().from(events).where(eq(events.code, 'STUB-101')).limit(1);

    if (demoUser && firstEvent) {
      const existingDemoBookings = await db
        .select({ id: bookings.id })
        .from(bookings)
        .where(eq(bookings.userId, demoUser.id))
        .limit(1);

      if (existingDemoBookings.length === 0) {
        await db.insert(bookings).values({
          userId: demoUser.id,
          eventId: firstEvent.id,
          tickets: 2,
          unitPricePaise: firstEvent.ticketPricePaise,
          totalPricePaise: firstEvent.ticketPricePaise * 2,
          status: 'confirmed',
        });
      }
    }

    logger.info(
      { adminEmail, demoEmail, eventCount: seedEvents.length },
      'Database seeded cleanly',
    );
  } finally {
    await pool.end();
  }
}

await main();
