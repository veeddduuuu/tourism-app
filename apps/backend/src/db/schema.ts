import { pgTable, uuid, text, decimal, integer, jsonb, boolean, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const states = pgTable('states', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  capital: text('capital'),
  region: text('region'),
  language: text('language'),
  description: text('description'),
  imageUrl: text('image_url'),
  bestSeason: text('best_season'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  nameUid: uniqueIndex('states_name_uidx').on(table.name),
}));

export const cities = pgTable('cities', {
  id: uuid('id').defaultRandom().primaryKey(),
  stateId: uuid('state_id').references(() => states.id),
  name: text('name').notNull(),
  lat: decimal('lat', { precision: 9, scale: 6 }),
  lng: decimal('lng', { precision: 9, scale: 6 }),
  description: text('description'),
  externalId: text('external_id'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  externalUid: uniqueIndex('cities_external_id_uidx').on(table.externalId),
  stateNameUid: uniqueIndex('cities_state_name_uidx').on(table.stateId, table.name),
}));

export const places = pgTable('places', {
  id: uuid('id').defaultRandom().primaryKey(),
  cityId: uuid('city_id').references(() => cities.id),
  name: text('name').notNull(),
  // heritage | temple | nature | beach | hill | museum | fort | other
  category: text('category'),
  lat: decimal('lat', { precision: 9, scale: 6 }),
  lng: decimal('lng', { precision: 9, scale: 6 }),
  rating: decimal('rating', { precision: 2, scale: 1 }),
  entryFee: integer('entry_fee'),
  timings: text('timings'),
  historyBrief: text('history_brief'),
  images: jsonb('images'),
  wikipediaUrl: text('wikipedia_url'),
  // Notability for ranking: Wikidata sitelink count (Wikipedia language editions).
  importance: integer('importance'),
  externalId: text('external_id'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  nameSearchIndex: index('places_fts').using('gin', sql`to_tsvector('english', ${table.name} || ' ' || COALESCE(${table.historyBrief}, ''))`),
  externalUid: uniqueIndex('places_external_id_uidx').on(table.externalId),
  cityNameUid: uniqueIndex('places_city_name_uidx').on(table.cityId, table.name),
}));

export const historyEntries = pgTable('history_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  placeId: uuid('place_id').references(() => places.id),
  era: text('era'), // 'ancient' | 'medieval' | 'british' | 'modern'
  year: integer('year'),
  eventTitle: text('event_title').notNull(),
  description: text('description'),
  mediaUrl: text('media_url'),
  externalId: text('external_id'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  externalUid: uniqueIndex('history_external_id_uidx').on(table.externalId),
}));

export const traditionalFoods = pgTable('traditional_foods', {
  id: uuid('id').defaultRandom().primaryKey(),
  stateId: uuid('state_id').references(() => states.id),
  name: text('name').notNull(),
  category: text('category'), // 'veg' | 'non-veg' | 'vegan' | 'sweet'
  prepTime: integer('prep_time'),
  difficulty: text('difficulty'),
  description: text('description'),
  imageUrl: text('image_url'),
  externalId: text('external_id'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  nameSearchIndex: index('foods_fts').using('gin', sql`to_tsvector('english', ${table.name} || ' ' || COALESCE(${table.description}, ''))`),
  externalUid: uniqueIndex('foods_external_id_uidx').on(table.externalId),
}));

export const recipes = pgTable('recipes', {
  id: uuid('id').defaultRandom().primaryKey(),
  foodId: uuid('food_id').references(() => traditionalFoods.id),
  ingredients: jsonb('ingredients'), // [{ name, qty, unit }]
  steps: jsonb('steps'), // [{ step_no, instruction }]
  nutritionalInfo: jsonb('nutritional_info'),
  videoUrl: text('video_url'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  foodUid: uniqueIndex('recipes_food_id_uidx').on(table.foodId),
}));

export const festivals = pgTable('festivals', {
  id: uuid('id').defaultRandom().primaryKey(),
  stateId: uuid('state_id').references(() => states.id),
  name: text('name').notNull(),
  month: integer('month'),
  durationDays: integer('duration_days'),
  description: text('description'),
  traditions: text('traditions'),
  isNational: boolean('is_national').default(false),
  externalId: text('external_id'),
  source: text('source'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  externalUid: uniqueIndex('festivals_external_id_uidx').on(table.externalId),
}));

export const hotels = pgTable('hotels', {
  id: uuid('id').defaultRandom().primaryKey(),
  cityId: uuid('city_id').references(() => cities.id),
  name: text('name').notNull(),
  stars: integer('stars'),
  pricePerNight: integer('price_per_night'),
  amenities: jsonb('amenities'),
  lat: decimal('lat', { precision: 9, scale: 6 }),
  lng: decimal('lng', { precision: 9, scale: 6 }),
  bookingUrl: text('booking_url'),
  rating: decimal('rating', { precision: 2, scale: 1 }),
  source: text('source'), // 'osm' | 'opentripmap' | 'manual'
});

// Identity lives in Clerk; a row maps the Clerk user id to Aaroh-owned data.
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  clerkUserId: text('clerk_user_id').unique(),
  // Verified primary email from Clerk when known (null until looked up).
  email: text('email').unique(),
  // Legacy email/password accounts only; never written since the Clerk switch.
  passwordHash: text('password_hash'),
  name: text('name'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const aiTrips = pgTable('ai_trips', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  budget: integer('budget'),
  duration: integer('duration'),
  preferences: jsonb('preferences'),
  generatedItinerary: jsonb('generated_itinerary'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  packingList:jsonb('packing_list'),
  packingListHash: text('packing_list_hash'),
  packingListGeneratedAt: timestamp('packing_list_generated_at', { withTimezone: true }),
  // Conversational trip editor turns: [{ role, content, at, mode?, changed_days? }]
  chatHistory: jsonb('chat_history'),
});

// Translator phrases a user chose to keep.
export const savedPhrases = pgTable('saved_phrases', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sourceLang: text('source_lang').notNull(),
  targetLang: text('target_lang').notNull(),
  sourceText: text('source_text').notNull(),
  translatedText: text('translated_text').notNull(),
  transliteration: text('transliteration'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userCreatedIdx: index('saved_phrases_user_created_idx').on(table.userId, table.createdAt),
}));

export const festivalReminders = pgTable('festival_reminders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  festivalId: uuid('festival_id').notNull().references(() => festivals.id, { onDelete: 'cascade' }),
  remindAt: timestamp('remind_at', { withTimezone: true }).notNull(),
  // IANA zone the user picked the time in; remind_at itself is UTC.
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  // scheduled | cancelled | sent. Nothing sends yet: no notification provider is chosen.
  deliveryState: text('delivery_state').notNull().default('scheduled'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userFestivalUid: uniqueIndex('festival_reminders_user_festival_uidx').on(table.userId, table.festivalId),
}));

// Curated, hosted place videos. Only `approved` rows are ever served.
export const curatedVideos = pgTable('curated_videos', {
  id: uuid('id').defaultRandom().primaryKey(),
  placeId: uuid('place_id').references(() => places.id, { onDelete: 'set null' }),
  stateId: uuid('state_id').references(() => states.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'),
  mediaUrl: text('media_url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  captionsUrl: text('captions_url'),
  durationS: integer('duration_s'),
  language: text('language'),
  credit: text('credit'),
  license: text('license'),
  // draft | approved | rejected
  moderationState: text('moderation_state').notNull().default('draft'),
  sortOrder: integer('sort_order').notNull().default(0),
  externalId: text('external_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  placeIdx: index('curated_videos_place_idx').on(table.placeId),
  stateIdx: index('curated_videos_state_idx').on(table.stateId),
  externalUid: uniqueIndex('curated_videos_external_id_uidx').on(table.externalId),
}));

// Cultural Passport check-ins. Raw coordinates are not stored: only the
// server-computed distance and the device-reported accuracy (retention policy
// is still open under Gate 3).
export const passportVisits = pgTable('passport_visits', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  placeId: uuid('place_id').notNull().references(() => places.id, { onDelete: 'cascade' }),
  // gps (only method implemented so far)
  method: text('method').notNull(),
  // verified | rejected
  status: text('status').notNull(),
  rejectReason: text('reject_reason'),
  distanceM: integer('distance_m'),
  accuracyM: integer('accuracy_m'),
  ruleVersion: text('rule_version').notNull(),
  visitedAt: timestamp('visited_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userPlaceIdx: index('passport_visits_user_place_idx').on(table.userId, table.placeId, table.visitedAt),
  userVisitedIdx: index('passport_visits_user_visited_idx').on(table.userId, table.visitedAt),
}));

export const userBadges = pgTable('user_badges', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  badgeId: text('badge_id').notNull(),
  ruleVersion: text('rule_version').notNull(),
  awardedAt: timestamp('awarded_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userBadgeUid: uniqueIndex('user_badges_user_badge_uidx').on(table.userId, table.badgeId),
}));

export const wishlistCollections = pgTable('wishlist_collections', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  revision: integer('revision').notNull(),
  entries: jsonb('entries').notNull(),
});
