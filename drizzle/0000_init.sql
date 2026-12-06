CREATE TYPE "public"."event_source" AS ENUM('counter-camera', 'kitchen-camera', 'manual');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('sold', 'wasted', 'produced', 'received');--> statement-breakpoint
CREATE TABLE "items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"unit" text NOT NULL,
	"on_hand" double precision DEFAULT 0 NOT NULL,
	"par_level" double precision NOT NULL,
	"reorder_point" double precision NOT NULL,
	"avg_daily_usage" double precision DEFAULT 0 NOT NULL,
	"lead_time_days" integer DEFAULT 0 NOT NULL,
	"pack_size" double precision DEFAULT 1 NOT NULL,
	"unit_cost" double precision DEFAULT 0 NOT NULL,
	"supplier" text NOT NULL,
	"is_prepared" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seen_alerts" (
	"key" text PRIMARY KEY NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"store_name" text NOT NULL,
	"demo_seeded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "stock_events" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"type" "event_type" NOT NULL,
	"quantity" double precision NOT NULL,
	"source" "event_source" NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"confidence" double precision,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stock_events" ADD CONSTRAINT "stock_events_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stock_events_occurred_at_idx" ON "stock_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "stock_events_item_id_idx" ON "stock_events" USING btree ("item_id");