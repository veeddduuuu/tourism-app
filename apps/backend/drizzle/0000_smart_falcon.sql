CREATE TABLE "ai_trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"budget" integer,
	"duration" integer,
	"preferences" jsonb,
	"generated_itinerary" jsonb,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"state_id" uuid,
	"name" text NOT NULL,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"description" text
);
--> statement-breakpoint
CREATE TABLE "festivals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"state_id" uuid,
	"name" text NOT NULL,
	"month" integer,
	"duration_days" integer,
	"description" text,
	"traditions" text,
	"is_national" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "history_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid,
	"era" text,
	"year" integer,
	"event_title" text NOT NULL,
	"description" text,
	"media_url" text
);
--> statement-breakpoint
CREATE TABLE "hotels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid,
	"name" text NOT NULL,
	"stars" integer,
	"price_per_night" integer,
	"amenities" jsonb,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"booking_url" text,
	"rating" numeric(2, 1),
	"source" text
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid,
	"name" text NOT NULL,
	"category" text,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"rating" numeric(2, 1),
	"entry_fee" integer,
	"timings" text,
	"history_brief" text,
	"images" jsonb,
	"wikipedia_url" text
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"food_id" uuid,
	"ingredients" jsonb,
	"steps" jsonb,
	"nutritional_info" jsonb,
	"video_url" text
);
--> statement-breakpoint
CREATE TABLE "states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"capital" text,
	"region" text,
	"language" text,
	"description" text,
	"image_url" text,
	"best_season" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "traditional_foods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"state_id" uuid,
	"name" text NOT NULL,
	"category" text,
	"prep_time" integer,
	"difficulty" text,
	"description" text,
	"image_url" text
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "ai_trips" ADD CONSTRAINT "ai_trips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_state_id_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."states"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "festivals" ADD CONSTRAINT "festivals_state_id_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."states"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_entries" ADD CONSTRAINT "history_entries_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hotels" ADD CONSTRAINT "hotels_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_food_id_traditional_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."traditional_foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "traditional_foods" ADD CONSTRAINT "traditional_foods_state_id_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."states"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "places_fts" ON "places" USING gin (to_tsvector('english', "name" || ' ' || COALESCE("history_brief", '')));--> statement-breakpoint
CREATE INDEX "foods_fts" ON "traditional_foods" USING gin (to_tsvector('english', "name" || ' ' || COALESCE("description", '')));