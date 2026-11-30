import '../config'; // Load env
import { db } from '../db';
import { sql } from 'drizzle-orm';

async function main() {
  console.log('Migrating database schema...');
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        name text,
        created_at timestamp with time zone DEFAULT now()
      );
    `);
    console.log('✓ Created users table');

    await db.execute(sql`
      ALTER TABLE ai_trips
      ALTER COLUMN user_id TYPE uuid USING NULLIF(user_id, '')::uuid;
    `);
    console.log('✓ Updated ai_trips user_id column');

    await db.execute(sql`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'ai_trips_user_id_users_id_fk'
        ) THEN
          ALTER TABLE ai_trips
          ADD CONSTRAINT ai_trips_user_id_users_id_fk
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
        END IF;
      END $$;
    `);
    console.log('✓ Added foreign key constraint on ai_trips');

    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

main();
