-- VIP-only community news feed. Everyone can read; only active VIP members can publish.
CREATE TABLE IF NOT EXISTS public.vip_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT 'Utilizador',
  author_avatar_url text,
  image_url text NOT NULL,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vip_news_created_at_idx
  ON public.vip_news (created_at DESC);

ALTER TABLE public.vip_news ENABLE ROW LEVEL SECURITY;

-- Honour the 30-day expiry when the current Cloud schema has that column.
-- Older installations without expires_at retain their existing membership behaviour.
CREATE OR REPLACE FUNCTION public.is_current_user_active_vip()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_expiry boolean;
  membership_active boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'vip_memberships'
      AND column_name = 'expires_at'
  ) INTO has_expiry;

  IF has_expiry THEN
    EXECUTE
      'SELECT EXISTS (
         SELECT 1 FROM public.vip_memberships
         WHERE user_id = $1 AND expires_at > now()
       )'
      INTO membership_active
      USING auth.uid();
    RETURN COALESCE(membership_active, false);
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.vip_memberships
    WHERE user_id = auth.uid()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_current_user_active_vip() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_active_vip() TO authenticated;

DROP POLICY IF EXISTS "Anyone can read VIP news" ON public.vip_news;
CREATE POLICY "Anyone can read VIP news"
  ON public.vip_news FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "VIP members can publish news" ON public.vip_news;
CREATE POLICY "VIP members can publish news"
  ON public.vip_news FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.is_current_user_active_vip()
  );

GRANT SELECT ON public.vip_news TO anon, authenticated;
GRANT INSERT ON public.vip_news TO authenticated;

CREATE OR REPLACE FUNCTION public.set_vip_news_author()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.author_id := auth.uid();

  SELECT
    COALESCE(
      NULLIF(btrim(p.display_name), ''),
      NULLIF(u.raw_user_meta_data->>'full_name', ''),
      NULLIF(u.raw_user_meta_data->>'name', ''),
      'Utilizador'
    ),
    COALESCE(
      p.avatar_url,
      u.raw_user_meta_data->>'avatar_url',
      u.raw_user_meta_data->>'picture'
    )
  INTO NEW.author_name, NEW.author_avatar_url
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.user_id = u.id
  WHERE u.id = auth.uid();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_vip_news_author_before_insert ON public.vip_news;
CREATE TRIGGER set_vip_news_author_before_insert
  BEFORE INSERT ON public.vip_news
  FOR EACH ROW EXECUTE FUNCTION public.set_vip_news_author();
