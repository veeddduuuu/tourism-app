-- Narrow additive extraction of the reminder table from 0004_spec_v1_user_data.
-- Does not mark the broad 0004 migration applied or modify other tables/data.
CREATE TABLE IF NOT EXISTS public.festival_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  festival_id uuid NOT NULL,
  remind_at timestamp with time zone NOT NULL,
  timezone text DEFAULT 'Asia/Kolkata' NOT NULL,
  delivery_state text DEFAULT 'scheduled' NOT NULL,
  note text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT festival_reminders_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT festival_reminders_festival_id_festivals_id_fk FOREIGN KEY (festival_id) REFERENCES public.festivals(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS festival_reminders_user_festival_uidx ON public.festival_reminders (user_id, festival_id);
