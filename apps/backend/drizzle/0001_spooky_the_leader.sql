ALTER TABLE "ai_trips" ADD COLUMN "packing_list" jsonb;--> statement-breakpoint
ALTER TABLE "ai_trips" ADD COLUMN "packing_list_hash" text;--> statement-breakpoint
ALTER TABLE "ai_trips" ADD COLUMN "packing_list_generated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cities" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "cities" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "cities" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "festivals" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "festivals" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "festivals" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "history_entries" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "history_entries" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "history_entries" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "states" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "states" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "traditional_foods" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "traditional_foods" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "traditional_foods" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
CREATE UNIQUE INDEX "cities_external_id_uidx" ON "cities" USING btree ("external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cities_state_name_uidx" ON "cities" USING btree ("state_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "festivals_external_id_uidx" ON "festivals" USING btree ("external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "history_external_id_uidx" ON "history_entries" USING btree ("external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "places_external_id_uidx" ON "places" USING btree ("external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "places_city_name_uidx" ON "places" USING btree ("city_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "recipes_food_id_uidx" ON "recipes" USING btree ("food_id");--> statement-breakpoint
CREATE UNIQUE INDEX "states_name_uidx" ON "states" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "foods_external_id_uidx" ON "traditional_foods" USING btree ("external_id");