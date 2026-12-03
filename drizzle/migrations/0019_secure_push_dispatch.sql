CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM public, anon, authenticated;
CREATE TABLE IF NOT EXISTS private.internal_keys (name text PRIMARY KEY, value text NOT NULL);
REVOKE ALL ON private.internal_keys FROM public, anon, authenticated;
INSERT INTO private.internal_keys(name,value) VALUES ('push_dispatch', encode(extensions.gen_random_bytes(32),'hex')) ON CONFLICT (name) DO NOTHING;

CREATE OR REPLACE FUNCTION public.verify_push_dispatch(_token text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(_token,'') <> '' AND EXISTS (SELECT 1 FROM private.internal_keys WHERE name='push_dispatch' AND value=_token)
$$;
REVOKE EXECUTE ON FUNCTION public.verify_push_dispatch(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_push_dispatch(text) TO service_role;

CREATE OR REPLACE FUNCTION public.dispatch_notification()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
DECLARE _s text;
BEGIN
  SELECT value INTO _s FROM private.internal_keys WHERE name='push_dispatch';
  PERFORM net.http_post(
    url := 'https://wdogfqacqybdtjenmjnr.supabase.co/functions/v1/send-push',
    body := jsonb_build_object('id', NEW.id),
    headers := jsonb_build_object('Content-Type','application/json','x-dispatch-secret',coalesce(_s,'')));
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.lookup_transfer_recipient(_code text)
 RETURNS TABLE(user_id uuid, display_name text, user_code text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Faça login'; END IF;
 IF _code IS NULL OR lower(trim(_code)) !~ '^mv[0-9]{8}$' THEN RAISE EXCEPTION 'ID inválido'; END IF;
 RETURN QUERY SELECT p.user_id, coalesce(nullif(trim(p.display_name),''),'Utilizador'), p.user_code
   FROM public.profiles p WHERE lower(p.user_code)=lower(trim(_code));
END $function$;