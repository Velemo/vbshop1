ALTER TABLE public.vip_news
  ADD COLUMN button_label text,
  ADD COLUMN button_url text;

ALTER TABLE public.vip_news
  ADD CONSTRAINT vip_news_button_pair CHECK (
    (button_label IS NULL AND button_url IS NULL)
    OR (button_label IS NOT NULL AND button_url IS NOT NULL)
  ),
  ADD CONSTRAINT vip_news_button_url_protocol CHECK (
    button_url IS NULL OR button_url ~* '^https?://'
  );

CREATE OR REPLACE FUNCTION public.vip_news_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE p record;
BEGIN
  NEW.author_id := auth.uid();
  NEW.likes_count := 0;
  NEW.comments_count := 0;
  NEW.created_at := now();
  NEW.button_label := NULLIF(btrim(coalesce(NEW.button_label, '')), '');
  NEW.button_url := NULLIF(btrim(coalesce(NEW.button_url, '')), '');
  IF NEW.media_type = 'none' THEN NEW.media_url := NULL; END IF;
  IF btrim(NEW.content) = '' AND NEW.media_url IS NULL THEN
    RAISE EXCEPTION 'A notícia precisa de texto ou mídia.';
  END IF;
  IF (NEW.button_label IS NULL) <> (NEW.button_url IS NULL) THEN
    RAISE EXCEPTION 'Preencha o nome e o link do botão, ou deixe ambos vazios.';
  END IF;
  IF NEW.button_url IS NOT NULL AND NEW.button_url !~* '^https?://' THEN
    RAISE EXCEPTION 'O link do botão deve começar por http:// ou https://.';
  END IF;
  SELECT display_name, avatar_url INTO p FROM public.profiles WHERE user_id = auth.uid();
  NEW.author_name := COALESCE(NULLIF(p.display_name, ''), 'Membro VIP');
  NEW.author_avatar_url := p.avatar_url;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_news_subscribers()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid;
BEGIN
  FOR v_user IN
    SELECT DISTINCT ps.user_id
    FROM public.push_subscriptions AS ps
  LOOP
    PERFORM public.notify_user(
      v_user,
      'Nova notícia no site',
      NEW.author_name || ' publicou uma nova notícia.',
      '/atualidade?noticia=' || NEW.id::text
    );
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER vip_news_notify_subscribers
AFTER INSERT ON public.vip_news
FOR EACH ROW
EXECUTE FUNCTION public.notify_news_subscribers();

ALTER TABLE public.p2p_offers
  ADD COLUMN contact_phone text,
  ADD CONSTRAINT p2p_offers_contact_phone_length CHECK (contact_phone IS NULL OR char_length(contact_phone) <= 40);

CREATE FUNCTION public.p2p_create_offer(
  _amount_vb numeric,
  _price_per_vb numeric,
  _mpesa_number text,
  _emola_number text,
  _mpesa_name text,
  _emola_name text,
  _contact_phone text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_offer uuid;
BEGIN
  v_offer := public.p2p_create_offer(
    _amount_vb,
    _price_per_vb,
    _mpesa_number,
    _emola_number,
    _mpesa_name,
    _emola_name
  );
  UPDATE public.p2p_offers
  SET contact_phone = NULLIF(btrim(coalesce(_contact_phone, '')), '')
  WHERE id = v_offer AND seller_id = auth.uid();
  RETURN v_offer;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.p2p_create_offer(numeric, numeric, text, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.p2p_create_offer(numeric, numeric, text, text, text, text, text) TO authenticated, service_role;

ALTER TABLE public.products
  ADD COLUMN hide_stock boolean NOT NULL DEFAULT false;