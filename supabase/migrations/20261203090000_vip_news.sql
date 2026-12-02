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
    AND EXISTS (
      SELECT 1 FROM public.vip_memberships vm
      WHERE vm.user_id = auth.uid()
    )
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
