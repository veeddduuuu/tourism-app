-- Narrow additive extraction from 0004_spec_v1_user_data. No other data changed.
CREATE TABLE IF NOT EXISTS public.saved_phrases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  source_lang text NOT NULL,
  target_lang text NOT NULL,
  source_text text NOT NULL,
  translated_text text NOT NULL,
  transliteration text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT saved_phrases_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS saved_phrases_user_created_idx ON public.saved_phrases (user_id, created_at);
