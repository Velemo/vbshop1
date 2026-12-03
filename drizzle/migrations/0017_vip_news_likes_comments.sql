CREATE TABLE public.vip_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL DEFAULT '',
  author_avatar_url text,
  content text NOT NULL DEFAULT '',
  media_url text,
  media_type text NOT NULL DEFAULT 'none' CHECK (media_type IN ('none','image','video')),
  likes_count integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (char_length(content) <= 5000)
);
CREATE INDEX vip_news_created_idx ON public.vip_news (created_at DESC);
CREATE INDEX vip_news_author_idx ON public.vip_news (author_id);
GRANT SELECT ON public.vip_news TO anon;
GRANT SELECT, INSERT, DELETE ON public.vip_news TO authenticated;
GRANT ALL ON public.vip_news TO service_role;
ALTER TABLE public.vip_news ENABLE ROW LEVEL SECURITY;
CREATE POLICY "News readable by all" ON public.vip_news FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "VIP publish news" ON public.vip_news FOR INSERT TO authenticated
  WITH CHECK (author_id = (select auth.uid()) AND (select public.is_vip((select auth.uid()))));
CREATE POLICY "Author or admin delete news" ON public.vip_news FOR DELETE TO authenticated
  USING (author_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.vip_news_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record;
BEGIN
  NEW.author_id := auth.uid();
  NEW.likes_count := 0; NEW.comments_count := 0; NEW.created_at := now();
  IF NEW.media_type = 'none' THEN NEW.media_url := NULL; END IF;
  IF btrim(NEW.content) = '' AND NEW.media_url IS NULL THEN RAISE EXCEPTION 'A notícia precisa de texto ou mídia.'; END IF;
  SELECT display_name, avatar_url INTO p FROM profiles WHERE user_id = auth.uid();
  NEW.author_name := COALESCE(NULLIF(p.display_name,''), 'Membro VIP');
  NEW.author_avatar_url := p.avatar_url;
  RETURN NEW;
END $$;
CREATE TRIGGER vip_news_before_insert BEFORE INSERT ON public.vip_news FOR EACH ROW EXECUTE FUNCTION public.vip_news_before_insert();

CREATE TABLE public.news_likes (
  news_id uuid NOT NULL REFERENCES public.vip_news(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (news_id, user_id)
);
CREATE INDEX news_likes_user_idx ON public.news_likes (user_id);
GRANT SELECT, INSERT, DELETE ON public.news_likes TO authenticated;
GRANT ALL ON public.news_likes TO service_role;
ALTER TABLE public.news_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own likes read" ON public.news_likes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own likes add" ON public.news_likes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own likes remove" ON public.news_likes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.news_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  news_id uuid NOT NULL REFERENCES public.vip_news(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  user_name text NOT NULL DEFAULT '',
  user_avatar_url text,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX news_comments_news_idx ON public.news_comments (news_id, created_at);
CREATE INDEX news_comments_user_idx ON public.news_comments (user_id);
GRANT SELECT ON public.news_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.news_comments TO authenticated;
GRANT ALL ON public.news_comments TO service_role;
ALTER TABLE public.news_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Comments readable by all" ON public.news_comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users comment" ON public.news_comments FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Author or admin delete comment" ON public.news_comments FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.news_comment_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record;
BEGIN
  NEW.user_id := auth.uid(); NEW.created_at := now(); NEW.body := btrim(NEW.body);
  SELECT display_name, avatar_url INTO p FROM profiles WHERE user_id = auth.uid();
  NEW.user_name := COALESCE(NULLIF(p.display_name,''), 'Utilizador');
  NEW.user_avatar_url := p.avatar_url;
  RETURN NEW;
END $$;
CREATE TRIGGER news_comment_before_insert BEFORE INSERT ON public.news_comments FOR EACH ROW EXECUTE FUNCTION public.news_comment_before_insert();

CREATE OR REPLACE FUNCTION public.news_counters() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'news_likes' THEN
    IF TG_OP = 'INSERT' THEN UPDATE vip_news SET likes_count = likes_count + 1 WHERE id = NEW.news_id;
    ELSE UPDATE vip_news SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.news_id; END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN UPDATE vip_news SET comments_count = comments_count + 1 WHERE id = NEW.news_id;
    ELSE UPDATE vip_news SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.news_id; END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER news_likes_count AFTER INSERT OR DELETE ON public.news_likes FOR EACH ROW EXECUTE FUNCTION public.news_counters();
CREATE TRIGGER news_comments_count AFTER INSERT OR DELETE ON public.news_comments FOR EACH ROW EXECUTE FUNCTION public.news_counters();
REVOKE EXECUTE ON FUNCTION public.news_counters(), public.vip_news_before_insert(), public.news_comment_before_insert() FROM public, anon, authenticated;