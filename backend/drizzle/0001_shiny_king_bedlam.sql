CREATE TYPE "public"."event_category" AS ENUM('concert', 'conference', 'sports', 'theatre');--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"venue" text NOT NULL,
	"category" "event_category" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ticket_price_paise" integer NOT NULL,
	"seats_available" integer NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_code_unique" UNIQUE("code"),
	CONSTRAINT "events_ticket_price_non_negative" CHECK ("events"."ticket_price_paise" >= 0),
	CONSTRAINT "events_seats_available_non_negative" CHECK ("events"."seats_available" >= 0)
);
--> statement-breakpoint
CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "events_category_starts_at_idx" ON "events" USING btree ("category","starts_at");--> statement-breakpoint
CREATE INDEX "events_ticket_price_idx" ON "events" USING btree ("ticket_price_paise");